import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertProjectSchema } from "@shared/schema";
import { useCreateProject } from "@/hooks/use-projects";
import { useLocation, Link } from "wouter";
import { z } from "zod";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import { Loader2, Calendar as CalendarIcon, ArrowRight, ArrowLeft, Heart, Check, Gift, Cake, MessageSquare, Plus, X } from "lucide-react";
import { PREDEFINED_PROMPTS, getDefaultCoverForOccasion } from "@/components/dashboard/DashboardContext";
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

type Step = "recipient" | "occasion" | "birthday-age" | "deadline" | "prompts";

export default function CreateProject() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const createProject = useCreateProject();
  const [step, setStep] = useState<Step>("recipient");
  const [selectedPrompts, setSelectedPrompts] = useState<string[]>([]);
  const [customPromptInput, setCustomPromptInput] = useState("");
  
  // Get org slug from URL params
  const orgSlug = new URLSearchParams(window.location.search).get("org");
  
  // Fetch organization details if org param is present (public endpoint, no membership required)
  const { data: organization } = useQuery<{ id: string; name: string; slug: string; logoUrl: string | null }>({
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
      if (selectedPrompts.length === 0 && occasionType) {
        const defaults = occasionPromptDefaults[occasionType] || [];
        setSelectedPrompts(defaults);
      }
      setStep("prompts");
    }
  };

  const prevStep = () => {
    if (step === "occasion") setStep("recipient");
    if (step === "birthday-age") setStep("occasion");
    if (step === "deadline") {
      // Go back to birthday age if occasion needs years
      if (needsYearsInput) {
        setStep("birthday-age");
      } else {
        setStep("occasion");
      }
    }
    if (step === "prompts") setStep("deadline");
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
      
      // Include organization ID if creating from an org link
      // Org projects get their cover from the org logo/default cover instead of occasion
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

  // Step numbers: recipient=1, occasion=2, birthday-age=2.5 (shows as 2), deadline=3, prompts=4
  const getStepNumber = () => {
    if (step === "recipient") return 1;
    if (step === "occasion") return 2;
    if (step === "birthday-age") return 2; // Sub-step of occasion
    if (step === "deadline") return 3;
    return 4;
  };
  const stepNumber = getStepNumber();

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="border-b border-border/50">
        <div className="container-width flex items-center justify-between h-16">
          <Link href="/">
            <span className="text-xl font-semibold tracking-tight">103Legacy</span>
          </Link>
          
          <div className="flex items-center gap-2">
            {[1, 2, 3].map((num) => (
              <div 
                key={num}
                className={`w-2 h-2 rounded-full transition-colors ${
                  num <= stepNumber ? "gold-bg" : "bg-muted"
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
                      <p className="text-sm text-muted-foreground mb-2">Step 1 of 4</p>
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
                      <p className="text-sm text-muted-foreground mb-2">Step 2 of 4</p>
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
                      <p className="text-sm text-muted-foreground mb-2">Step 2 of 4</p>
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
                      <p className="text-sm text-muted-foreground mb-2">Step 3 of 4</p>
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
                        disabled={!canProceedFromDeadline}
                        onClick={nextStep}
                        data-testid="button-next-to-prompts"
                      >
                        Next
                        <ArrowRight className="ml-2 h-5 w-5" />
                      </Button>
                    </div>
                  </motion.div>
                )}

                {step === "prompts" && (
                  <motion.div
                    key="prompts"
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
                          <MessageSquare className="w-8 h-8 text-white" />
                        </div>
                      )}
                      <p className="text-sm text-muted-foreground mb-2">Step 4 of 4</p>
                      <h1 className="text-3xl sm:text-4xl font-bold">Choose Prompt(s)</h1>
                      <p className="text-muted-foreground mt-2">
                        Each contributor will choose one to answer
                      </p>
                    </div>

                    <div className="space-y-2 sm:space-y-3 max-h-[40vh] overflow-y-auto">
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
                            className={`flex items-center gap-2 sm:gap-3 p-3 sm:p-4 rounded-xl border-2 cursor-pointer transition-all ${
                              isSelected 
                                ? 'border-[#C9A36A] bg-[#C9A36A]/10' 
                                : 'border-border hover:border-[#C9A36A]/50'
                            }`}
                            data-testid={`prompt-option-${prompt.replace(/\s+/g, '-').toLowerCase()}`}
                          >
                            <div className={`w-5 h-5 shrink-0 rounded border-2 flex items-center justify-center transition-colors ${
                              isSelected 
                                ? 'bg-[#C9A36A] border-[#C9A36A]' 
                                : 'border-[#C9A36A]'
                            }`}>
                              {isSelected && <Check className="w-3 h-3 text-white" />}
                            </div>
                            <span className="text-sm sm:text-base">{prompt}</span>
                          </div>
                        );
                      })}
                      
                      {/* Custom prompts that were added */}
                      {selectedPrompts.filter(p => !PREDEFINED_PROMPTS.includes(p)).map((prompt) => (
                        <div 
                          key={prompt}
                          className="flex items-center gap-2 sm:gap-3 p-3 sm:p-4 rounded-xl border-2 border-[#C9A36A] bg-[#C9A36A]/10"
                          data-testid={`prompt-option-custom-${prompt.replace(/\s+/g, '-').toLowerCase()}`}
                        >
                          <div className="w-5 h-5 shrink-0 rounded border-2 bg-[#C9A36A] border-[#C9A36A] flex items-center justify-center">
                            <Check className="w-3 h-3 text-white" />
                          </div>
                          <span className="text-sm sm:text-base flex-1">{prompt}</span>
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

                    {/* Add custom prompt */}
                    <div className="flex gap-2">
                      <Input
                        placeholder="Add your own prompt..."
                        value={customPromptInput}
                        onChange={(e) => setCustomPromptInput(e.target.value)}
                        className="flex-1 h-12 text-sm sm:text-base rounded-xl"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && customPromptInput.trim()) {
                            e.preventDefault();
                            if (!selectedPrompts.includes(customPromptInput.trim())) {
                              setSelectedPrompts(prev => [...prev, customPromptInput.trim()]);
                            }
                            setCustomPromptInput("");
                          }
                        }}
                        data-testid="input-custom-prompt"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        className="h-12 px-4 rounded-xl"
                        onClick={() => {
                          if (customPromptInput.trim() && !selectedPrompts.includes(customPromptInput.trim())) {
                            setSelectedPrompts(prev => [...prev, customPromptInput.trim()]);
                            setCustomPromptInput("");
                          }
                        }}
                        disabled={!customPromptInput.trim()}
                        data-testid="button-add-custom-prompt"
                      >
                        <Plus className="w-5 h-5" />
                      </Button>
                    </div>

                    {selectedPrompts.length > 0 && (
                      <p className="text-sm text-[#C9A36A] text-center font-medium">
                        {selectedPrompts.length} prompt{selectedPrompts.length !== 1 ? 's' : ''} selected
                      </p>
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

      <footer className="py-4 text-center text-sm text-muted-foreground border-t border-border/50">
        <p>Questions? <a href="mailto:support@103legacy.com" className="underline">support@103legacy.com</a></p>
      </footer>
    </div>
  );
}
