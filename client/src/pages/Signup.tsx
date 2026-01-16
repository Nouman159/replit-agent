import { useState, useMemo } from "react";
import { useLocation, Link, useSearch } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { X, ChevronDown, Loader2, Eye, EyeOff } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type CountryCode = {
  code: string;
  name: string;
  flag: string;
  dialCode: string;
};

const countryCodes: CountryCode[] = [
  { code: "US", name: "United States", flag: "🇺🇸", dialCode: "+1" },
  { code: "CA", name: "Canada", flag: "🇨🇦", dialCode: "+1" },
  { code: "GB", name: "United Kingdom", flag: "🇬🇧", dialCode: "+44" },
  { code: "AU", name: "Australia", flag: "🇦🇺", dialCode: "+61" },
  { code: "DE", name: "Germany", flag: "🇩🇪", dialCode: "+49" },
  { code: "FR", name: "France", flag: "🇫🇷", dialCode: "+33" },
  { code: "MX", name: "Mexico", flag: "🇲🇽", dialCode: "+52" },
];

export default function Signup() {
  const [, setLocation] = useLocation();
  const searchString = useSearch();
  const redirectUrl = useMemo(() => {
    const params = new URLSearchParams(searchString);
    return params.get("redirect") || "";
  }, [searchString]);
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [usePassword, setUsePassword] = useState(false);
  const [selectedCountry, setSelectedCountry] = useState<CountryCode>(countryCodes[0]);

  const signupMutation = useMutation({
    mutationFn: async (data: { name: string; phone: string; password?: string }) => {
      const response = await apiRequest("POST", "/api/auth/signup", data);
      return response.json();
    },
    onSuccess: (data) => {
      if (data.authenticated) {
        queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
        if (redirectUrl) {
          setLocation(redirectUrl);
        } else if (data.firstProjectId) {
          setLocation(`/p/${data.firstProjectId}`);
        } else {
          setLocation("/create");
        }
      } else {
        const fullPhone = `${selectedCountry.dialCode}${phone.replace(/\D/g, "")}`;
        const verifyUrl = `/verify?phone=${encodeURIComponent(fullPhone)}&name=${encodeURIComponent(name)}${redirectUrl ? `&redirect=${encodeURIComponent(redirectUrl)}` : ""}`;
        setLocation(verifyUrl);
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
    if (!name.trim() || !phone.trim()) {
      toast({
        title: "Required fields",
        description: "Please enter your name and phone number",
        variant: "destructive",
      });
      return;
    }
    if (usePassword && password.length < 6) {
      toast({
        title: "Password too short",
        description: "Password must be at least 6 characters",
        variant: "destructive",
      });
      return;
    }
    const fullPhone = `${selectedCountry.dialCode}${phone.replace(/\D/g, "")}`;
    signupMutation.mutate({ 
      name: name.trim(), 
      phone: fullPhone,
      ...(usePassword ? { password } : {})
    });
  };

  const formatPhoneInput = (value: string) => {
    const digits = value.replace(/\D/g, "");
    if (digits.length <= 3) return digits;
    if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6, 10)}`;
  };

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
                placeholder=""
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-14 text-base bg-muted/50 border-border/50"
                data-testid="input-name"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">
                Phone <span className="text-destructive">*</span>
              </label>
              <div className="flex gap-2">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      className="h-14 px-3 bg-muted/50 border-border/50 gap-2"
                      data-testid="button-country-selector"
                    >
                      <span className="text-lg">{selectedCountry.flag}</span>
                      <ChevronDown className="w-4 h-4 text-muted-foreground" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="w-56">
                    {countryCodes.map((country) => (
                      <DropdownMenuItem
                        key={country.code}
                        onClick={() => setSelectedCountry(country)}
                        className="gap-3"
                      >
                        <span className="text-lg">{country.flag}</span>
                        <span>{country.name}</span>
                        <span className="text-muted-foreground ml-auto">{country.dialCode}</span>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
                <Input
                  type="tel"
                  placeholder="Phone number"
                  value={phone}
                  onChange={(e) => setPhone(formatPhoneInput(e.target.value))}
                  className="h-14 flex-1 text-base bg-muted/50 border-border/50"
                  data-testid="input-phone"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium">
                  Password {usePassword && <span className="text-destructive">*</span>}
                </label>
                <button
                  type="button"
                  onClick={() => setUsePassword(!usePassword)}
                  className="text-xs gold-accent hover:underline"
                  data-testid="button-toggle-auth-method"
                >
                  {usePassword ? "Use SMS verification instead" : "Use password instead"}
                </button>
              </div>
              {usePassword && (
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
              )}
              {!usePassword && (
                <p className="text-xs text-muted-foreground">
                  We'll send you a verification code via text message
                </p>
              )}
            </div>

            <Button
              type="submit"
              className="w-full h-14 text-base gold-bg hover:opacity-90 mt-8"
              disabled={signupMutation.isPending || !name.trim() || !phone.trim() || (usePassword && password.length < 6)}
              data-testid="button-submit"
            >
              {signupMutation.isPending ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                usePassword ? "Create Account" : "Continue"
              )}
            </Button>
          </form>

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
