import { useState, useMemo } from "react";
import { useLocation, Link, useSearch } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { X, ChevronDown, Loader2 } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";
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
  const [selectedCountry, setSelectedCountry] = useState<CountryCode>(countryCodes[0]);

  const signupMutation = useMutation({
    mutationFn: async (data: { name: string; phone: string }) => {
      return apiRequest("POST", "/api/auth/signup", data);
    },
    onSuccess: () => {
      const fullPhone = `${selectedCountry.dialCode}${phone.replace(/\D/g, "")}`;
      const verifyUrl = `/verify?phone=${encodeURIComponent(fullPhone)}&name=${encodeURIComponent(name)}${redirectUrl ? `&redirect=${encodeURIComponent(redirectUrl)}` : ""}`;
      setLocation(verifyUrl);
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
    const fullPhone = `${selectedCountry.dialCode}${phone.replace(/\D/g, "")}`;
    signupMutation.mutate({ name: name.trim(), phone: fullPhone });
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
            Your number is only used for verification & event updates. We won't call you or give it to anyone.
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

            <Button
              type="submit"
              className="w-full h-14 text-base gold-bg hover:opacity-90 mt-8"
              disabled={signupMutation.isPending || !name.trim() || !phone.trim()}
              data-testid="button-submit"
            >
              {signupMutation.isPending ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                "Continue"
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
