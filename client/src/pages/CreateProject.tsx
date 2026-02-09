import { useState, useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertProjectSchema } from "@shared/schema";
import { useCreateProject } from "@/hooks/use-projects";
import { useLocation, Link } from "wouter";
import { z } from "zod";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Loader2, Calendar as CalendarIcon, ArrowRight, ArrowLeft, Heart, Check, Gift, Cake, MessageSquare, Plus, X, Monitor, Package, Truck, Clock, AlertCircle, Settings2 } from "lucide-react";
import videoCardImage from "@assets/video-card-frame.png";
import { PREDEFINED_PROMPTS, getDefaultCoverForOccasion, getDefaultWhyMessage } from "@/components/dashboard/DashboardContext";
import { useToast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { format } from "date-fns";

// Helper function to parse date string as local date (avoids timezone issues)
function parseLocalDate(dateStr: string): Date {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(year, month - 1, day);
}

// Helper function to get ordinal suffix (1st, 2nd, 3rd, etc.)
function getOrdinalSuffix(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return s[(v - 20) % 10] || s[v] || s[0];
}

const OCCASION_OPTIONS = [
  "Birthday",
  "Anniversary",
  "Work Anniversary",
  "Wedding",
  "Engagement",
  "Graduation",
  "Retirement",
  "Baby Shower",
  "Valentines",
  "Mother's Day",
  "Father's Day",
  "Thank You",
  "Get Well Soon",
  "Farewell",
  "Other",
];

const formSchema = insertProjectSchema.extend({
  ownerEmail: z.string().optional(),
  recipientFullName: z.string().min(2, "Recipient name is required"),
  occasionType: z.string().min(1, "Please select an occasion"),
  birthdayAge: z.number().optional(),
  occasionDate: z.string().optional(),
  deliveryDeadline: z.string().min(1, "Please select a deadline date"),
  message: z.string().optional(),
});

type Step = "recipient" | "occasion" | "birthday-age" | "deadline" | "video-card";

type VideoCardChoice = "none" | "ship-now" | "we-handle";

type TimelineTier = "unavailable" | "ship-now-only" | "both" | "we-handle-recommended";

function getTimelineTier(deadlineStr: string): { tier: TimelineTier; daysOut: number } {
  const deadline = parseLocalDate(deadlineStr);
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const diffMs = deadline.getTime() - now.getTime();
  const daysOut = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  if (daysOut < 3) return { tier: "unavailable", daysOut };
  if (daysOut <= 7) return { tier: "ship-now-only", daysOut };
  if (daysOut <= 21) return { tier: "both", daysOut };
  return { tier: "we-handle-recommended", daysOut };
}

export default function CreateProject() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const createProject = useCreateProject();
  const [step, setStep] = useState<Step>("recipient");
  const [selectedPrompts, setSelectedPrompts] = useState<string[]>([]);
  const [customPromptInput, setCustomPromptInput] = useState("");
  const [videoCardChoice, setVideoCardChoice] = useState<VideoCardChoice>("none");
  const [adjustedDeadline, setAdjustedDeadline] = useState<string | null>(null);
  const [showCustomizePrompts, setShowCustomizePrompts] = useState(false);
  const promptsDefaulted = useRef(false);
  
  // Get org slug from URL params
  const orgSlug = new URLSearchParams(window.location.search).get("org");
  
  // Fetch organization details if org param is present (public endpoint, no membership required)
  const { data: organization } = useQuery<{ id: string; name: string; slug: string; logoUrl: string | null; hideVideoCardUpsell?: boolean }>({
    queryKey: ["/api/organizations/public", orgSlug],
    enabled: !!orgSlug,
  });

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      recipientFullName: "",
      occasionType: "",
      birthdayAge: undefined,
      ownerEmail: "",
      occasionDate: "",
      deliveryDeadline: "",
      message: "",
    },
  });

  // Read occasion from URL params (from campaign landing pages)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const occasionParam = params.get("occasion");
    if (occasionParam) {
      form.setValue("occasionType", occasionParam);
    }
  }, [form]);

  const recipientName = form.watch("recipientFullName");
  const occasionType = form.watch("occasionType");
  const birthdayAge = form.watch("birthdayAge");
  const deliveryDeadline = form.watch("deliveryDeadline");

  useEffect(() => {
    if (videoCardChoice === "we-handle" && deliveryDeadline) {
      const deadline = parseLocalDate(deliveryDeadline);
      const adjusted = new Date(deadline);
      adjusted.setDate(adjusted.getDate() - 10);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (adjusted <= today) {
        setVideoCardChoice("none");
        setAdjustedDeadline(null);
      } else {
        setAdjustedDeadline(format(adjusted, "yyyy-MM-dd"));
      }
    }
  }, [deliveryDeadline, videoCardChoice]);

  const canProceedFromRecipient = recipientName && recipientName.trim().length >= 2;
  const canProceedFromOccasion = occasionType && occasionType.length > 0;
  const canProceedFromBirthdayAge = birthdayAge && birthdayAge > 0 && birthdayAge <= 150;
  const canProceedFromDeadline = deliveryDeadline && deliveryDeadline.length > 0;
  const canSubmit = selectedPrompts.length > 0;

  // Occasions that require years input
  const occasionsWithYears = ["Birthday", "Anniversary", "Work Anniversary"];
  const needsYearsInput = occasionsWithYears.includes(occasionType || "");

  const occasionPromptDefaults: Record<string, string[]> = {
    "Birthday": [
      "Share your favorite memory with them",
      "Share why you love them",
    ],
    "Anniversary": [
      "Share your favorite memory with them",
      "Share why you love them",
    ],
    "Work Anniversary": [
      "Share what you admire about them",
      "Share how they have impacted you",
    ],
    "Wedding": [
      "Wish them congratulations",
      "Share a story that shows your relationship",
    ],
    "Baby Shower": [
      "Wish them congratulations",
      "Share why you love them",
    ],
    "Graduation": [
      "Wish them congratulations",
      "Share how they have impacted you",
    ],
    "Retirement": [
      "Share how they have impacted you",
      "Share your favorite memory with them",
    ],
    "Valentines": [
      "Share why you love them",
      "Share your favorite memory with them",
    ],
    "Mother's Day": [
      "Share why you love them",
      "Share your favorite memory with them",
    ],
    "Thank You": [
      "Share how they have impacted you",
      "Share what you admire about them",
    ],
    "Get Well Soon": [
      "Share why you love them",
      "Share your favorite memory with them",
    ],
    "Farewell": [
      "Share how they have impacted you",
      "Share your favorite memory with them",
    ],
  };

  const timelineInfo = deliveryDeadline ? getTimelineTier(deliveryDeadline) : null;
  const skipVideoCard = !!organization?.hideVideoCardUpsell;
  const isLastStep = (skipVideoCard && step === "deadline") || step === "video-card";

  // Auto-select default prompts when reaching the final step (only once)
  useEffect(() => {
    if (isLastStep && !promptsDefaulted.current && occasionType) {
      const defaults = occasionPromptDefaults[occasionType] || [];
      if (defaults.length > 0) {
        setSelectedPrompts(defaults);
      }
      promptsDefaulted.current = true;
    }
  }, [isLastStep, occasionType]);

  const nextStep = () => {
    if (step === "recipient" && canProceedFromRecipient) {
      setStep("occasion");
    } else if (step === "occasion" && canProceedFromOccasion) {
      if (needsYearsInput) {
        setStep("birthday-age");
      } else {
        setStep("deadline");
      }
    } else if (step === "birthday-age" && canProceedFromBirthdayAge) {
      setStep("deadline");
    } else if (step === "deadline" && canProceedFromDeadline) {
      if (!skipVideoCard) {
        setStep("video-card");
      }
    }
  };

  const prevStep = () => {
    if (step === "occasion") setStep("recipient");
    if (step === "birthday-age") setStep("occasion");
    if (step === "deadline") {
      if (needsYearsInput) {
        setStep("birthday-age");
      } else {
        setStep("occasion");
      }
    }
    if (step === "video-card") setStep("deadline");
  };

  const handleVideoCardSelect = (choice: VideoCardChoice) => {
    setVideoCardChoice(choice);
    if (choice === "we-handle" && deliveryDeadline) {
      const deadline = parseLocalDate(deliveryDeadline);
      const adjusted = new Date(deadline);
      adjusted.setDate(adjusted.getDate() - 10);
      setAdjustedDeadline(format(adjusted, "yyyy-MM-dd"));
    } else {
      setAdjustedDeadline(null);
    }
  };

  async function onSubmit(values: z.infer<typeof formSchema>) {
    try {
      const promptQuestions = selectedPrompts.map((q, i) => ({
        id: `prompt-${i}`,
        question: q,
        order: i + 1
      }));
      
      const projectData: any = {
        ...values,
        ownerEmail: values.ownerEmail || "",
        message: values.message || "",
        promptQuestions,
      };

      if (videoCardChoice !== "none") {
        projectData.videoCardInterest = videoCardChoice;
      }
      if (videoCardChoice === "we-handle" && adjustedDeadline) {
        projectData.deliveryDeadline = adjustedDeadline;
      }
      
      if (organization?.id) {
        projectData.organizationId = organization.id;
      } else {
        projectData.coverImageUrl = getDefaultCoverForOccasion(values.occasionType);
      }
      
      const project = await createProject.mutateAsync(projectData);
      toast({
        title: "Project created!",
        description: organization ? `Project created for ${organization.name}` : "Your video gift project is ready.",
      });
      setLocation(`/p/${project.id}`);
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Something went wrong",
        variant: "destructive",
      });
    }
  }

  const getStepNumber = () => {
    if (step === "recipient") return 1;
    if (step === "occasion") return 2;
    if (step === "birthday-age") return 2;
    if (step === "deadline") return 3;
    if (step === "video-card") return 4;
    return 3;
  };
  const stepNumber = getStepNumber();
  const totalSteps = skipVideoCard ? 3 : 4;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="border-b border-border/50">
        <div className="container-width flex items-center justify-between h-16">
          <Link href="/">
            <span className="text-xl font-semibold tracking-tight">103Legacy</span>
          </Link>
          
          <div className="flex items-center gap-2">
            {[1, 2, 3, 4].map((num) => (
              <div 
                key={num}
                className={`w-2 h-2 rounded-full transition-colors ${
                  num <= Math.min(stepNumber, 4) ? "gold-bg" : "bg-muted"
                }`}
              />
            ))}
          </div>

          <Link href="/">
            <Button variant="ghost" size="sm">Cancel</Button>
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)}>
              <AnimatePresence mode="wait">
                {step === "recipient" && (
                  <motion.div
                    key="recipient"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="space-y-8"
                  >
                    <div className="text-center">
                      {organization?.logoUrl ? (
                        <img src={organization.logoUrl} alt={organization.name} className="w-16 h-16 mx-auto mb-4 rounded-lg object-cover" />
                      ) : (
                        <div className="w-16 h-16 mx-auto mb-4 rounded-full gold-bg flex items-center justify-center">
                          <Heart className="w-8 h-8 text-white" />
                        </div>
                      )}
                      <p className="text-sm text-muted-foreground mb-2">Step 1 of {totalSteps}</p>
                      <h1 className="text-3xl sm:text-4xl font-bold">Who is this for?</h1>
                      <p className="text-muted-foreground mt-2">The person who will receive this video gift</p>
                    </div>

                    <FormField
                      control={form.control}
                      name="recipientFullName"
                      render={({ field }) => (
                        <FormItem>
                          <FormControl>
                            <Input
                              {...field}
                              placeholder="Their name"
                              className="h-14 text-lg text-center border-2 rounded-xl"
                              autoFocus
                              data-testid="input-recipient-name"
                            />
                          </FormControl>
                          <FormMessage className="text-center" />
                        </FormItem>
                      )}
                    />

                    <Button
                      type="button"
                      size="lg"
                      className="w-full h-14 btn-primary-solid rounded-xl"
                      disabled={!canProceedFromRecipient}
                      onClick={nextStep}
                      data-testid="button-next-recipient"
                    >
                      Continue
                      <ArrowRight className="ml-2 w-4 h-4" />
                    </Button>
                  </motion.div>
                )}

                {step === "occasion" && (
                  <motion.div
                    key="occasion"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="space-y-6"
                  >
                    <div className="text-center">
                      {organization?.logoUrl ? (
                        <img src={organization.logoUrl} alt={organization.name} className="w-16 h-16 mx-auto mb-4 rounded-lg object-cover" />
                      ) : (
                        <div className="w-16 h-16 mx-auto mb-4 rounded-full gold-bg flex items-center justify-center">
                          <Gift className="w-8 h-8 text-white" />
                        </div>
                      )}
                      <p className="text-sm text-muted-foreground mb-2">Step 2 of {totalSteps}</p>
                      <h1 className="text-3xl sm:text-4xl font-bold">What's the occasion?</h1>
                      <p className="text-muted-foreground mt-2">
                        Video gift for {recipientName}
                      </p>
                    </div>

                    <FormField
                      control={form.control}
                      name="occasionType"
                      render={({ field }) => (
                        <FormItem>
                          <FormControl>
                            <div className="grid grid-cols-2 gap-2">
                              {OCCASION_OPTIONS.map((occasion) => (
                                <button
                                  key={occasion}
                                  type="button"
                                  onClick={() => field.onChange(occasion)}
                                  className={`p-3 rounded-xl border-2 text-sm font-medium transition-all ${
                                    field.value === occasion
                                      ? "border-[#C9A36A] bg-[#C9A36A]/10 text-[#C9A36A]"
                                      : "border-border hover:border-[#C9A36A]/50"
                                  }`}
                                  data-testid={`button-occasion-${occasion.toLowerCase().replace(/[^a-z]/g, '-')}`}
                                >
                                  {occasion}
                                </button>
                              ))}
                            </div>
                          </FormControl>
                          <FormMessage className="text-center" />
                        </FormItem>
                      )}
                    />

                    <div className="flex gap-3">
                      <Button
                        type="button"
                        variant="outline"
                        size="lg"
                        className="h-14 px-6 rounded-xl"
                        onClick={prevStep}
                      >
                        <ArrowLeft className="w-4 h-4" />
                      </Button>
                      <Button
                        type="button"
                        size="lg"
                        className="flex-1 h-14 btn-primary-solid rounded-xl"
                        disabled={!canProceedFromOccasion}
                        onClick={nextStep}
                        data-testid="button-next-occasion"
                      >
                        Continue
                        <ArrowRight className="ml-2 w-4 h-4" />
                      </Button>
                    </div>
                  </motion.div>
                )}

                {step === "birthday-age" && (
                  <motion.div
                    key="birthday-age"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="space-y-8"
                  >
                    <div className="text-center">
                      {organization?.logoUrl ? (
                        <img src={organization.logoUrl} alt={organization.name} className="w-16 h-16 mx-auto mb-4 rounded-lg object-cover" />
                      ) : (
                        <div className="w-16 h-16 mx-auto mb-4 rounded-full gold-bg flex items-center justify-center">
                          <Cake className="w-8 h-8 text-white" />
                        </div>
                      )}
                      <p className="text-sm text-muted-foreground mb-2">Step 2 of {totalSteps}</p>
                      <h1 className="text-3xl sm:text-4xl font-bold">
                        {occasionType === "Birthday" 
                          ? `How old is ${recipientName} turning?`
                          : occasionType === "Anniversary"
                          ? `Which anniversary is this?`
                          : `How many years?`}
                      </h1>
                      <p className="text-muted-foreground mt-2">
                        This will be shown in the project title
                      </p>
                    </div>

                    <FormField
                      control={form.control}
                      name="birthdayAge"
                      render={({ field }) => (
                        <FormItem>
                          <FormControl>
                            <Input
                              type="text"
                              inputMode="numeric"
                              pattern="[0-9]*"
                              placeholder={occasionType === "Birthday" ? "Age" : "Years"}
                              className="h-14 text-lg text-center border-2 rounded-xl"
                              autoFocus
                              value={field.value != null ? String(field.value) : ""}
                              onChange={(e) => {
                                const raw = e.target.value.replace(/[^0-9]/g, "");
                                if (raw === "") {
                                  field.onChange(undefined);
                                } else {
                                  const num = parseInt(raw, 10);
                                  if (num <= 150) field.onChange(num);
                                }
                              }}
                              data-testid="input-birthday-age"
                            />
                          </FormControl>
                          <FormMessage className="text-center" />
                        </FormItem>
                      )}
                    />

                    <div className="flex gap-3">
                      <Button
                        type="button"
                        variant="outline"
                        size="lg"
                        className="h-14 px-6 rounded-xl"
                        onClick={prevStep}
                      >
                        <ArrowLeft className="w-4 h-4" />
                      </Button>
                      <Button
                        type="button"
                        size="lg"
                        className="flex-1 h-14 btn-primary-solid rounded-xl"
                        disabled={!canProceedFromBirthdayAge}
                        onClick={nextStep}
                        data-testid="button-next-birthday-age"
                      >
                        Continue
                        <ArrowRight className="ml-2 w-4 h-4" />
                      </Button>
                    </div>
                  </motion.div>
                )}

                {step === "deadline" && (
                  <motion.div
                    key="deadline"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="space-y-8"
                  >
                    <div className="text-center">
                      {organization?.logoUrl ? (
                        <img src={organization.logoUrl} alt={organization.name} className="w-16 h-16 mx-auto mb-4 rounded-lg object-cover" />
                      ) : (
                        <div className="w-16 h-16 mx-auto mb-4 rounded-full gold-bg flex items-center justify-center">
                          <CalendarIcon className="w-8 h-8 text-white" />
                        </div>
                      )}
                      <p className="text-sm text-muted-foreground mb-2">Step 3 of {totalSteps}</p>
                      <h1 className="text-3xl sm:text-4xl font-bold">When do you need it?</h1>
                      <p className="text-muted-foreground mt-2">
                        {recipientName}'s {needsYearsInput && birthdayAge 
                          ? `${birthdayAge}${getOrdinalSuffix(birthdayAge)} ${occasionType}` 
                          : occasionType} Gift
                      </p>
                    </div>

                    <FormField
                      control={form.control}
                      name="deliveryDeadline"
                      render={({ field }) => (
                        <FormItem className="flex flex-col items-center">
                          <Popover>
                            <PopoverTrigger asChild>
                              <FormControl>
                                <Button
                                  variant="outline"
                                  className="w-full h-14 text-lg border-2 rounded-xl justify-start pl-4"
                                  data-testid="input-deadline"
                                >
                                  <CalendarIcon className="mr-3 h-5 w-5 text-muted-foreground" />
                                  {field.value ? (
                                    format(parseLocalDate(field.value), "MMMM d, yyyy")
                                  ) : (
                                    <span className="text-muted-foreground">Pick a date</span>
                                  )}
                                </Button>
                              </FormControl>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0" align="center">
                              <Calendar
                                mode="single"
                                selected={field.value ? parseLocalDate(field.value) : undefined}
                                onSelect={(date) => {
                                  if (date) {
                                    field.onChange(format(date, "yyyy-MM-dd"));
                                  }
                                }}
                                disabled={(date) => date < new Date()}
                                initialFocus
                              />
                            </PopoverContent>
                          </Popover>
                          <FormMessage className="text-center" />
                        </FormItem>
                      )}
                    />

                    <p className="text-sm text-muted-foreground text-center">
                      Contributors will be reminded to submit before this date
                    </p>

                    {skipVideoCard && canProceedFromDeadline && (
                      <Button
                        type="button"
                        variant="ghost"
                        className="w-full justify-center gap-2 text-muted-foreground"
                        onClick={() => setShowCustomizePrompts(true)}
                        data-testid="button-customize-prompts-deadline"
                      >
                        <Settings2 className="w-4 h-4" />
                        Customize Prompts
                        {selectedPrompts.length > 0 && (
                          <span className="text-xs bg-[#C9A36A]/20 text-[#C9A36A] px-2 py-0.5 rounded-full">
                            {selectedPrompts.length}
                          </span>
                        )}
                      </Button>
                    )}

                    <div className="flex gap-3">
                      <Button
                        type="button"
                        variant="outline"
                        size="lg"
                        className="h-14 px-6 rounded-xl"
                        onClick={prevStep}
                      >
                        <ArrowLeft className="w-4 h-4" />
                      </Button>
                      {skipVideoCard ? (
                        <Button
                          type="submit"
                          size="lg"
                          className="flex-1 h-14 btn-primary-solid rounded-xl"
                          disabled={createProject.isPending || !canSubmit || !canProceedFromDeadline}
                          data-testid="button-create-project"
                        >
                          {createProject.isPending ? (
                            <>
                              <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                              Creating...
                            </>
                          ) : (
                            <>
                              <Check className="mr-2 h-5 w-5" />
                              Create Project
                            </>
                          )}
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          size="lg"
                          className="flex-1 h-14 btn-primary-solid rounded-xl"
                          disabled={!canProceedFromDeadline}
                          onClick={nextStep}
                          data-testid="button-next-to-video-card"
                        >
                          Next
                          <ArrowRight className="ml-2 h-5 w-5" />
                        </Button>
                      )}
                    </div>
                  </motion.div>
                )}

                {step === "video-card" && (
                  <motion.div
                    key="video-card"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="space-y-6"
                  >
                    <div className="text-center">
                      <div className="w-16 h-16 mx-auto mb-4 rounded-full gold-bg flex items-center justify-center">
                        <Package className="w-8 h-8 text-white" />
                      </div>
                      <p className="text-sm text-muted-foreground mb-2">Step 4 of {totalSteps}</p>
                      <h1 className="text-3xl sm:text-4xl font-bold">Make it physical</h1>
                      <p className="text-muted-foreground mt-2">
                        Add a keepsake Video Card for {recipientName}?
                      </p>
                    </div>

                    {timelineInfo?.tier === "unavailable" ? (
                      <div className="space-y-4">
                        <div className="flex items-start gap-3 p-4 rounded-xl bg-muted/50 border border-border">
                          <AlertCircle className="w-5 h-5 text-muted-foreground shrink-0 mt-0.5" />
                          <div>
                            <p className="text-sm font-medium">Video Card not available for this timeline</p>
                            <p className="text-sm text-muted-foreground mt-1">
                              Video Cards need at least 3 days for shipping. Your deadline is {timelineInfo.daysOut === 0 ? "today" : timelineInfo.daysOut === 1 ? "tomorrow" : `in ${timelineInfo.daysOut} days`}.
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          className="w-full p-4 rounded-xl border-2 border-[#C9A36A] bg-[#C9A36A]/10 text-left"
                          onClick={() => {
                            handleVideoCardSelect("none");
                            nextStep();
                          }}
                          data-testid="button-skip-video-card"
                        >
                          <div className="flex items-center gap-3">
                            <Monitor className="w-6 h-6 text-[#C9A36A]" />
                            <div>
                              <p className="font-semibold">Continue with digital video</p>
                              <p className="text-sm text-muted-foreground">Your compilation will be ready to share digitally</p>
                            </div>
                          </div>
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="relative overflow-hidden rounded-xl border-2 border-border p-4">
                          <div className="flex gap-4 items-center">
                            <div className="w-24 h-24 shrink-0 rounded-lg overflow-hidden bg-muted">
                              <img 
                                src={videoCardImage} 
                                alt="Video Card" 
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="font-semibold text-lg">Video Card</p>
                              <p className="text-sm text-muted-foreground">Physical card with a built-in HD screen that plays your video</p>
                              <p className="text-lg font-bold mt-1 text-[#C9A36A]">$100</p>
                            </div>
                          </div>
                        </div>

                        {timelineInfo?.tier === "ship-now-only" && (
                          <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-[#C9A36A]/10">
                            <Clock className="w-4 h-4 text-[#C9A36A] shrink-0 mt-0.5" />
                            <p className="text-sm text-[#C9A36A]">
                              Tight timeline! We recommend ordering now and loading the video yourself when it's ready.
                            </p>
                          </div>
                        )}

                        {timelineInfo?.tier === "we-handle-recommended" && (
                          <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-[#C9A36A]/10">
                            <Check className="w-4 h-4 text-[#C9A36A] shrink-0 mt-0.5" />
                            <p className="text-sm text-[#C9A36A]">
                              Plenty of time! We can load the video and ship it directly to {recipientName}.
                            </p>
                          </div>
                        )}

                        {(timelineInfo?.tier === "ship-now-only" || timelineInfo?.tier === "both") && (
                          <button
                            type="button"
                            onClick={() => handleVideoCardSelect("ship-now")}
                            className={`w-full p-4 rounded-xl border-2 text-left transition-all ${
                              videoCardChoice === "ship-now"
                                ? "border-[#C9A36A] bg-[#C9A36A]/10"
                                : "border-border"
                            }`}
                            data-testid="button-ship-now"
                          >
                            <div className="flex items-start gap-3">
                              <div className={`w-5 h-5 shrink-0 mt-0.5 rounded-full border-2 flex items-center justify-center transition-colors ${
                                videoCardChoice === "ship-now" ? "bg-[#C9A36A] border-[#C9A36A]" : "border-[#C9A36A]"
                              }`}>
                                {videoCardChoice === "ship-now" && <Check className="w-3 h-3 text-white" />}
                              </div>
                              <div>
                                <p className="font-semibold flex items-center gap-2">
                                  <Truck className="w-4 h-4" />
                                  Order card now, I'll load the video
                                </p>
                                <p className="text-sm text-muted-foreground mt-1">
                                  Card ships to you right away. When your video compilation is ready, you'll load it onto the card yourself.
                                </p>
                              </div>
                            </div>
                          </button>
                        )}

                        {(timelineInfo?.tier === "both" || timelineInfo?.tier === "we-handle-recommended") && (
                          <button
                            type="button"
                            onClick={() => handleVideoCardSelect("we-handle")}
                            className={`w-full p-4 rounded-xl border-2 text-left transition-all ${
                              videoCardChoice === "we-handle"
                                ? "border-[#C9A36A] bg-[#C9A36A]/10"
                                : "border-border"
                            }`}
                            data-testid="button-we-handle"
                          >
                            <div className="flex items-start gap-3">
                              <div className={`w-5 h-5 shrink-0 mt-0.5 rounded-full border-2 flex items-center justify-center transition-colors ${
                                videoCardChoice === "we-handle" ? "bg-[#C9A36A] border-[#C9A36A]" : "border-[#C9A36A]"
                              }`}>
                                {videoCardChoice === "we-handle" && <Check className="w-3 h-3 text-white" />}
                              </div>
                              <div>
                                <p className="font-semibold flex items-center gap-2">
                                  <Gift className="w-4 h-4" />
                                  We handle everything
                                  {timelineInfo?.tier === "we-handle-recommended" && (
                                    <span className="text-xs px-2 py-0.5 rounded-full gold-bg text-white font-medium">Recommended</span>
                                  )}
                                </p>
                                <p className="text-sm text-muted-foreground mt-1">
                                  We'll compile the video, load it onto the card, and ship it directly to {recipientName}.
                                </p>
                                {videoCardChoice === "we-handle" && adjustedDeadline && (
                                  <div className="mt-2 flex items-start gap-2 p-2 rounded-lg bg-muted/50">
                                    <Clock className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />
                                    <p className="text-xs text-muted-foreground">
                                      Contributors will need to submit by <span className="font-semibold text-foreground">{format(parseLocalDate(adjustedDeadline), "MMMM d")}</span> so we have time to compile, load, and ship the card.
                                    </p>
                                  </div>
                                )}
                              </div>
                            </div>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleVideoCardSelect("none")}
                          className={`w-full p-3 rounded-xl border-2 text-left transition-all ${
                            videoCardChoice === "none"
                              ? "border-[#C9A36A] bg-[#C9A36A]/10"
                              : "border-border"
                          }`}
                          data-testid="button-no-video-card"
                        >
                          <div className="flex items-center gap-3">
                            <div className={`w-5 h-5 shrink-0 rounded-full border-2 flex items-center justify-center transition-colors ${
                              videoCardChoice === "none" ? "bg-[#C9A36A] border-[#C9A36A]" : "border-[#C9A36A]"
                            }`}>
                              {videoCardChoice === "none" && <Check className="w-3 h-3 text-white" />}
                            </div>
                            <div>
                              <p className="font-medium text-sm">No thanks, just the digital video</p>
                            </div>
                          </div>
                        </button>
                      </div>
                    )}

                    <Button
                      type="button"
                      variant="ghost"
                      className="w-full justify-center gap-2 text-muted-foreground"
                      onClick={() => setShowCustomizePrompts(true)}
                      data-testid="button-customize-prompts-video-card"
                    >
                      <Settings2 className="w-4 h-4" />
                      Customize Prompts
                      {selectedPrompts.length > 0 && (
                        <span className="text-xs bg-[#C9A36A]/20 text-[#C9A36A] px-2 py-0.5 rounded-full">
                          {selectedPrompts.length}
                        </span>
                      )}
                    </Button>

                    <div className="flex gap-3">
                      <Button
                        type="button"
                        variant="outline"
                        size="lg"
                        className="h-14 px-6 rounded-xl"
                        onClick={prevStep}
                      >
                        <ArrowLeft className="w-4 h-4" />
                      </Button>
                      <Button
                        type="submit"
                        size="lg"
                        className="flex-1 h-14 btn-primary-solid rounded-xl"
                        disabled={createProject.isPending || !canSubmit}
                        data-testid="button-create-project"
                      >
                        {createProject.isPending ? (
                          <>
                            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                            Creating...
                          </>
                        ) : (
                          <>
                            <Check className="mr-2 h-5 w-5" />
                            Create Project
                          </>
                        )}
                      </Button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </form>
          </Form>
        </div>
      </main>

      <Dialog open={showCustomizePrompts} onOpenChange={setShowCustomizePrompts}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Customize Prompts</DialogTitle>
            <p className="text-sm text-muted-foreground">
              Choose what contributors will be asked, and optionally add a personal message explaining why you're making this video.
            </p>
          </DialogHeader>

          <div className="space-y-6 pt-2">
            <div className="space-y-3">
              <label className="text-sm font-medium">Prompt Questions</label>
              <p className="text-xs text-muted-foreground">Each contributor will choose one to answer</p>
              <div className="space-y-2 max-h-[30vh] overflow-y-auto">
                {PREDEFINED_PROMPTS.map((prompt) => {
                  const isSelected = selectedPrompts.includes(prompt);
                  return (
                    <div 
                      key={prompt}
                      onClick={() => {
                        if (isSelected) {
                          setSelectedPrompts(prev => prev.filter(p => p !== prompt));
                        } else {
                          setSelectedPrompts(prev => [...prev, prompt]);
                        }
                      }}
                      className={`flex items-center gap-2 p-3 rounded-lg border-2 cursor-pointer transition-all ${
                        isSelected 
                          ? 'border-[#C9A36A] bg-[#C9A36A]/10' 
                          : 'border-border hover:border-[#C9A36A]/50'
                      }`}
                      data-testid={`dialog-prompt-option-${prompt.replace(/\s+/g, '-').toLowerCase()}`}
                    >
                      <div className={`w-5 h-5 shrink-0 rounded border-2 flex items-center justify-center transition-colors ${
                        isSelected 
                          ? 'bg-[#C9A36A] border-[#C9A36A]' 
                          : 'border-[#C9A36A]'
                      }`}>
                        {isSelected && <Check className="w-3 h-3 text-white" />}
                      </div>
                      <span className="text-sm">{prompt}</span>
                    </div>
                  );
                })}

                {selectedPrompts.filter(p => !PREDEFINED_PROMPTS.includes(p)).map((prompt) => (
                  <div 
                    key={prompt}
                    className="flex items-center gap-2 p-3 rounded-lg border-2 border-[#C9A36A] bg-[#C9A36A]/10"
                    data-testid={`dialog-prompt-option-custom-${prompt.replace(/\s+/g, '-').toLowerCase()}`}
                  >
                    <div className="w-5 h-5 shrink-0 rounded border-2 bg-[#C9A36A] border-[#C9A36A] flex items-center justify-center">
                      <Check className="w-3 h-3 text-white" />
                    </div>
                    <span className="text-sm flex-1">{prompt}</span>
                    <button
                      type="button"
                      onClick={() => setSelectedPrompts(prev => prev.filter(p => p !== prompt))}
                      className="p-1 hover:bg-muted rounded"
                    >
                      <X className="w-4 h-4 text-muted-foreground" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex gap-2">
                <Input
                  placeholder="Add your own prompt..."
                  value={customPromptInput}
                  onChange={(e) => setCustomPromptInput(e.target.value)}
                  className="flex-1 text-sm rounded-lg"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && customPromptInput.trim()) {
                      e.preventDefault();
                      if (!selectedPrompts.includes(customPromptInput.trim())) {
                        setSelectedPrompts(prev => [...prev, customPromptInput.trim()]);
                      }
                      setCustomPromptInput("");
                    }
                  }}
                  data-testid="dialog-input-custom-prompt"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => {
                    if (customPromptInput.trim() && !selectedPrompts.includes(customPromptInput.trim())) {
                      setSelectedPrompts(prev => [...prev, customPromptInput.trim()]);
                      setCustomPromptInput("");
                    }
                  }}
                  disabled={!customPromptInput.trim()}
                  data-testid="dialog-button-add-custom-prompt"
                >
                  <Plus className="w-4 h-4" />
                </Button>
              </div>

              {selectedPrompts.length > 0 && (
                <p className="text-xs text-[#C9A36A] font-medium">
                  {selectedPrompts.length} prompt{selectedPrompts.length !== 1 ? 's' : ''} selected
                </p>
              )}
            </div>

            <div className="space-y-3">
              <label className="text-sm font-medium" htmlFor="why-message">Why we're making this video</label>
              <p className="text-xs text-muted-foreground">This message will be shown to contributors so they understand the occasion</p>
              <Textarea
                id="why-message"
                value={form.watch("message") || ""}
                onChange={(e) => form.setValue("message", e.target.value)}
                placeholder={getDefaultWhyMessage(recipientName || "the recipient", occasionType || "special occasion")}
                className="resize-none text-sm rounded-lg"
                rows={3}
                data-testid="dialog-textarea-why-message"
              />
            </div>

            <Button
              type="button"
              className="w-full btn-primary-solid rounded-lg"
              onClick={() => setShowCustomizePrompts(false)}
              data-testid="dialog-button-done-prompts"
            >
              Done
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <footer className="py-4 text-center text-sm text-muted-foreground border-t border-border/50">
        <p>Questions? <a href="mailto:support@103legacy.com" className="underline">support@103legacy.com</a></p>
      </footer>
    </div>
  );
}
