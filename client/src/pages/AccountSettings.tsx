import { useState, useEffect } from "react";
import { useLocation, Link, Redirect } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft, Loader2, Mail, Phone, CheckCircle, User, Pencil, LogOut, Settings, Trash2, AlertTriangle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";

type AuthMeResponse = {
  user: {
    id: string;
    fullName: string;
    email?: string;
    phone?: string;
  };
  projects: Array<{ id: string; recipientFullName: string; occasionType: string; status: string }>;
};

export default function AccountSettings() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  
  // Email state
  const [email, setEmail] = useState("");
  const [emailVerificationCode, setEmailVerificationCode] = useState("");
  const [showEmailVerification, setShowEmailVerification] = useState(false);
  const [pendingEmail, setPendingEmail] = useState("");
  const [isAddingEmail, setIsAddingEmail] = useState(false);
  
  // Phone state
  const [phone, setPhone] = useState("");
  const [phoneVerificationCode, setPhoneVerificationCode] = useState("");
  const [showPhoneVerification, setShowPhoneVerification] = useState(false);
  const [pendingPhone, setPendingPhone] = useState("");
  const [isAddingPhone, setIsAddingPhone] = useState(false);
  
  // Name editing state
  const [isEditingName, setIsEditingName] = useState(false);
  const [newName, setNewName] = useState("");
  
  // Delete account state
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");

  const { data, isLoading } = useQuery<AuthMeResponse>({
    queryKey: ["/api/auth/me"],
  });
  
  const user = data?.user;

  // Name update mutation
  const updateNameMutation = useMutation({
    mutationFn: async (data: { fullName: string }) => {
      const response = await apiRequest("PATCH", "/api/auth/profile", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
      toast({
        title: "Name updated",
        description: "Your name has been updated successfully",
      });
      setIsEditingName(false);
      setNewName("");
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update name",
        variant: "destructive",
      });
    },
  });

  // Email mutations
  const addEmailMutation = useMutation({
    mutationFn: async (data: { email: string }) => {
      const response = await apiRequest("POST", "/api/auth/add-email", data);
      return response.json();
    },
    onSuccess: (data) => {
      if (data.requiresVerification) {
        setPendingEmail(email);
        setShowEmailVerification(true);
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
        setIsAddingEmail(false);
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
      setEmailVerificationCode("");
      setShowEmailVerification(false);
      setPendingEmail("");
      setIsAddingEmail(false);
    },
    onError: (error: Error) => {
      toast({
        title: "Verification failed",
        description: error.message || "Invalid or expired code",
        variant: "destructive",
      });
    },
  });

  // Phone mutations
  const addPhoneMutation = useMutation({
    mutationFn: async (data: { phone: string }) => {
      const response = await apiRequest("POST", "/api/auth/add-phone", data);
      return response.json();
    },
    onSuccess: (data) => {
      if (data.requiresVerification) {
        setPendingPhone(phone);
        setShowPhoneVerification(true);
        toast({
          title: "Check your phone",
          description: "We sent a verification code to your phone",
        });
      } else {
        queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
        toast({
          title: "Phone added",
          description: "Your phone number has been added to your account",
        });
        setPhone("");
        setIsAddingPhone(false);
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to add phone number",
        variant: "destructive",
      });
    },
  });

  const verifyPhoneMutation = useMutation({
    mutationFn: async (data: { phone: string; code: string }) => {
      const response = await apiRequest("POST", "/api/auth/verify-add-phone", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
      toast({
        title: "Phone verified",
        description: "Your phone number has been added to your account",
      });
      setPhone("");
      setPhoneVerificationCode("");
      setShowPhoneVerification(false);
      setPendingPhone("");
      setIsAddingPhone(false);
    },
    onError: (error: Error) => {
      toast({
        title: "Verification failed",
        description: error.message || "Invalid or expired code",
        variant: "destructive",
      });
    },
  });

  // Sign out mutation
  const signOutMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/auth/logout");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
      setLocation("/");
    },
  });

  // Delete account mutation
  const deleteAccountMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("DELETE", "/api/auth/account");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
      toast({
        title: "Account deleted",
        description: "Your account has been permanently deleted",
      });
      setLocation("/");
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete account",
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
    if (!emailVerificationCode.trim() || emailVerificationCode.length !== 6) {
      toast({
        title: "Invalid code",
        description: "Please enter the 6-digit verification code",
        variant: "destructive",
      });
      return;
    }
    verifyEmailMutation.mutate({ 
      email: pendingEmail, 
      code: emailVerificationCode.trim() 
    });
  };

  const handleAddPhone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone.trim()) {
      toast({
        title: "Invalid phone",
        description: "Please enter a valid phone number",
        variant: "destructive",
      });
      return;
    }
    addPhoneMutation.mutate({ phone: phone.trim() });
  };

  const handleVerifyPhone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!phoneVerificationCode.trim() || phoneVerificationCode.length !== 6) {
      toast({
        title: "Invalid code",
        description: "Please enter the 6-digit verification code",
        variant: "destructive",
      });
      return;
    }
    verifyPhoneMutation.mutate({ 
      phone: pendingPhone, 
      code: phoneVerificationCode.trim() 
    });
  };

  const handleUpdateName = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      toast({
        title: "Invalid name",
        description: "Please enter your name",
        variant: "destructive",
      });
      return;
    }
    updateNameMutation.mutate({ fullName: newName.trim() });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#C9A36A]" />
      </div>
    );
  }

  if (!user) {
    return <Redirect to="/login" />;
  }

  const hasRealEmail = user.email && !user.email.endsWith("@phone.local");
  const hasPhone = user.phone && !user.phone.includes("placeholder");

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
          <Settings className="w-5 h-5 text-[#C9A36A]" />
          <h1 className="text-xl font-semibold">Account Settings</h1>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 max-w-2xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-6"
        >
          {/* Profile Card */}
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center">
                  <User className="w-8 h-8 text-muted-foreground" />
                </div>
                <div className="flex-1">
                  {isEditingName ? (
                    <form onSubmit={handleUpdateName} className="flex items-center gap-2">
                      <Input
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        placeholder="Enter your name"
                        className="h-10"
                        autoFocus
                        data-testid="input-name"
                      />
                      <Button 
                        type="submit" 
                        size="sm"
                        disabled={updateNameMutation.isPending}
                        data-testid="button-save-name"
                      >
                        {updateNameMutation.isPending ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          "Save"
                        )}
                      </Button>
                      <Button 
                        type="button" 
                        variant="outline" 
                        size="sm"
                        onClick={() => {
                          setIsEditingName(false);
                          setNewName("");
                        }}
                        data-testid="button-cancel-name"
                      >
                        Cancel
                      </Button>
                    </form>
                  ) : (
                    <div className="flex items-center gap-2">
                      <h2 className="text-xl font-semibold" data-testid="text-name">{user.fullName}</h2>
                      <button
                        onClick={() => {
                          setNewName(user.fullName);
                          setIsEditingName(true);
                        }}
                        className="p-1 hover-elevate rounded"
                        data-testid="button-edit-name"
                      >
                        <Pencil className="w-4 h-4 text-muted-foreground" />
                      </button>
                    </div>
                  )}
                  <p className="text-sm text-muted-foreground">Account Owner</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Contact Information */}
          <Card>
            <CardHeader>
              <CardTitle>Contact Information</CardTitle>
              <CardDescription>Manage your email and phone number</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Phone Section */}
              {hasPhone ? (
                <div className="flex items-center gap-3 p-4 bg-muted/50 rounded-lg">
                  <Phone className="w-5 h-5 text-muted-foreground" />
                  <div className="flex-1">
                    <p className="text-sm text-muted-foreground">Phone</p>
                    <p className="font-medium" data-testid="text-phone">{user.phone}</p>
                  </div>
                  <CheckCircle className="w-5 h-5 text-green-500" />
                </div>
              ) : !isAddingPhone ? (
                <button
                  onClick={() => setIsAddingPhone(true)}
                  className="w-full flex items-center gap-3 p-4 border border-dashed rounded-lg hover-elevate text-left"
                  data-testid="button-start-add-phone"
                >
                  <Phone className="w-5 h-5 text-muted-foreground" />
                  <div>
                    <p className="font-medium">Add Phone Number</p>
                    <p className="text-sm text-muted-foreground">Add a phone number for SMS notifications</p>
                  </div>
                </button>
              ) : !showPhoneVerification ? (
                <Card className="border-dashed">
                  <CardContent className="pt-4">
                    <form onSubmit={handleAddPhone} className="space-y-4">
                      <div className="flex items-center gap-2 mb-2">
                        <Phone className="w-5 h-5" />
                        <span className="font-medium">Add Phone Number</span>
                      </div>
                      <Input
                        type="tel"
                        placeholder="+1 (555) 123-4567"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="h-12"
                        data-testid="input-phone"
                      />
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          className="flex-1"
                          onClick={() => {
                            setIsAddingPhone(false);
                            setPhone("");
                          }}
                          data-testid="button-cancel-phone"
                        >
                          Cancel
                        </Button>
                        <Button
                          type="submit"
                          className="flex-1 gold-bg"
                          disabled={addPhoneMutation.isPending || !phone.trim()}
                          data-testid="button-add-phone"
                        >
                          {addPhoneMutation.isPending ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            "Send Code"
                          )}
                        </Button>
                      </div>
                    </form>
                  </CardContent>
                </Card>
              ) : (
                <Card className="border-dashed">
                  <CardContent className="pt-4">
                    <form onSubmit={handleVerifyPhone} className="space-y-4">
                      <p className="text-sm text-muted-foreground mb-2">
                        We sent a verification code to <strong>{pendingPhone}</strong>
                      </p>
                      <Input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        placeholder="Enter 6-digit code"
                        value={phoneVerificationCode}
                        onChange={(e) => setPhoneVerificationCode(e.target.value.replace(/\D/g, ""))}
                        className="h-12 text-center text-lg tracking-widest"
                        data-testid="input-phone-code"
                      />
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          className="flex-1"
                          onClick={() => {
                            setShowPhoneVerification(false);
                            setPhoneVerificationCode("");
                            setIsAddingPhone(false);
                          }}
                          data-testid="button-cancel-phone-verify"
                        >
                          Cancel
                        </Button>
                        <Button
                          type="submit"
                          className="flex-1 gold-bg"
                          disabled={verifyPhoneMutation.isPending || phoneVerificationCode.length !== 6}
                          data-testid="button-verify-phone"
                        >
                          {verifyPhoneMutation.isPending ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            "Verify"
                          )}
                        </Button>
                      </div>
                      <button
                        type="button"
                        onClick={() => addPhoneMutation.mutate({ phone: pendingPhone })}
                        className="text-sm text-muted-foreground hover:text-foreground w-full text-center"
                        disabled={addPhoneMutation.isPending}
                        data-testid="button-resend-phone"
                      >
                        {addPhoneMutation.isPending ? "Sending..." : "Resend code"}
                      </button>
                    </form>
                  </CardContent>
                </Card>
              )}

              {/* Email Section */}
              {hasRealEmail ? (
                <div className="flex items-center gap-3 p-4 bg-muted/50 rounded-lg">
                  <Mail className="w-5 h-5 text-muted-foreground" />
                  <div className="flex-1">
                    <p className="text-sm text-muted-foreground">Email</p>
                    <p className="font-medium" data-testid="text-email">{user.email}</p>
                  </div>
                  <CheckCircle className="w-5 h-5 text-green-500" />
                </div>
              ) : !isAddingEmail ? (
                <button
                  onClick={() => setIsAddingEmail(true)}
                  className="w-full flex items-center gap-3 p-4 border border-dashed rounded-lg hover-elevate text-left"
                  data-testid="button-start-add-email"
                >
                  <Mail className="w-5 h-5 text-muted-foreground" />
                  <div>
                    <p className="font-medium">Add Email Address</p>
                    <p className="text-sm text-muted-foreground">Add an email to receive notifications</p>
                  </div>
                </button>
              ) : !showEmailVerification ? (
                <Card className="border-dashed">
                  <CardContent className="pt-4">
                    <form onSubmit={handleAddEmail} className="space-y-4">
                      <div className="flex items-center gap-2 mb-2">
                        <Mail className="w-5 h-5" />
                        <span className="font-medium">Add Email Address</span>
                      </div>
                      <Input
                        type="email"
                        placeholder="Enter your email address"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="h-12"
                        data-testid="input-email"
                      />
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          className="flex-1"
                          onClick={() => {
                            setIsAddingEmail(false);
                            setEmail("");
                          }}
                          data-testid="button-cancel-email"
                        >
                          Cancel
                        </Button>
                        <Button
                          type="submit"
                          className="flex-1 gold-bg"
                          disabled={addEmailMutation.isPending || !email.trim()}
                          data-testid="button-add-email"
                        >
                          {addEmailMutation.isPending ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            "Send Code"
                          )}
                        </Button>
                      </div>
                    </form>
                  </CardContent>
                </Card>
              ) : (
                <Card className="border-dashed">
                  <CardContent className="pt-4">
                    <form onSubmit={handleVerifyEmail} className="space-y-4">
                      <p className="text-sm text-muted-foreground mb-2">
                        We sent a verification code to <strong>{pendingEmail}</strong>
                      </p>
                      <Input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        placeholder="Enter 6-digit code"
                        value={emailVerificationCode}
                        onChange={(e) => setEmailVerificationCode(e.target.value.replace(/\D/g, ""))}
                        className="h-12 text-center text-lg tracking-widest"
                        data-testid="input-email-code"
                      />
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          className="flex-1"
                          onClick={() => {
                            setShowEmailVerification(false);
                            setEmailVerificationCode("");
                            setIsAddingEmail(false);
                          }}
                          data-testid="button-cancel-email-verify"
                        >
                          Cancel
                        </Button>
                        <Button
                          type="submit"
                          className="flex-1 gold-bg"
                          disabled={verifyEmailMutation.isPending || emailVerificationCode.length !== 6}
                          data-testid="button-verify-email"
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
                        data-testid="button-resend-email"
                      >
                        {addEmailMutation.isPending ? "Sending..." : "Resend code"}
                      </button>
                    </form>
                  </CardContent>
                </Card>
              )}
            </CardContent>
          </Card>

          {/* Sign Out */}
          <Card>
            <CardContent className="pt-6">
              <Button
                variant="outline"
                className="w-full text-destructive hover:text-destructive"
                onClick={() => signOutMutation.mutate()}
                disabled={signOutMutation.isPending}
                data-testid="button-signout"
              >
                <LogOut className="w-4 h-4 mr-2" />
                {signOutMutation.isPending ? "Signing out..." : "Sign Out"}
              </Button>
            </CardContent>
          </Card>

          {/* Delete Account */}
          <Card className="border-destructive/20">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg text-destructive flex items-center gap-2">
                <AlertTriangle className="w-5 h-5" />
                Danger Zone
              </CardTitle>
              <CardDescription>
                Permanently delete your account and all associated data
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Dialog open={showDeleteDialog} onOpenChange={(open) => {
                setShowDeleteDialog(open);
                if (!open) setDeleteConfirmation("");
              }}>
                <DialogTrigger asChild>
                  <Button
                    variant="destructive"
                    className="w-full"
                    data-testid="button-delete-account"
                  >
                    <Trash2 className="w-4 h-4 mr-2" />
                    Delete My Account
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle className="text-destructive flex items-center gap-2">
                      <AlertTriangle className="w-5 h-5" />
                      Delete Account
                    </DialogTitle>
                    <DialogDescription>
                      This action cannot be undone. This will permanently delete your account, all your projects, and remove your data from our servers.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="py-4">
                    <p className="text-sm text-muted-foreground mb-2">
                      Type <span className="font-semibold text-foreground">DELETE</span> to confirm:
                    </p>
                    <Input
                      value={deleteConfirmation}
                      onChange={(e) => setDeleteConfirmation(e.target.value)}
                      placeholder="Type DELETE to confirm"
                      data-testid="input-delete-confirmation"
                    />
                  </div>
                  <DialogFooter>
                    <Button
                      variant="outline"
                      onClick={() => {
                        setShowDeleteDialog(false);
                        setDeleteConfirmation("");
                      }}
                      data-testid="button-cancel-delete"
                    >
                      Cancel
                    </Button>
                    <Button
                      variant="destructive"
                      onClick={() => deleteAccountMutation.mutate()}
                      disabled={deleteConfirmation !== "DELETE" || deleteAccountMutation.isPending}
                      data-testid="button-confirm-delete"
                    >
                      {deleteAccountMutation.isPending ? (
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      ) : (
                        <Trash2 className="w-4 h-4 mr-2" />
                      )}
                      Delete Account
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </CardContent>
          </Card>
        </motion.div>
      </main>
    </div>
  );
}
