import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertProjectSchema } from "@shared/schema";
import { useCreateProject } from "@/hooks/use-projects";
import { useLocation, Link } from "wouter";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import { Loader2, Calendar as CalendarIcon, ArrowRight, ArrowLeft, Heart, Check, Gift } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { format } from "date-fns";

const OCCASION_OPTIONS = [
  "Birthday",
  "Anniversary",
  "Wedding",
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
  occasionDate: z.string().optional(),
  deliveryDeadline: z.string().min(1, "Please select a deadline date"),
  message: z.string().optional(),
});

type Step = "recipient" | "occasion" | "deadline";

export default function CreateProject() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const createProject = useCreateProject();
  const [step, setStep] = useState<Step>("recipient");

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      recipientFullName: "",
      occasionType: "",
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
  const deliveryDeadline = form.watch("deliveryDeadline");

  const canProceedFromRecipient = recipientName && recipientName.trim().length >= 2;
  const canProceedFromOccasion = occasionType && occasionType.length > 0;
  const canSubmit = deliveryDeadline && deliveryDeadline.length > 0;

  const nextStep = () => {
    if (step === "recipient" && canProceedFromRecipient) {
      setStep("occasion");
    } else if (step === "occasion" && canProceedFromOccasion) {
      setStep("deadline");
    }
  };

  const prevStep = () => {
    if (step === "occasion") setStep("recipient");
    if (step === "deadline") setStep("occasion");
  };

  async function onSubmit(values: z.infer<typeof formSchema>) {
    try {
      const project = await createProject.mutateAsync({
        ...values,
        ownerEmail: values.ownerEmail || "",
        message: values.message || "",
      });
      toast({
        title: "Project created!",
        description: "Your video gift project is ready.",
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

  const stepNumber = step === "recipient" ? 1 : step === "occasion" ? 2 : 3;

  return (
    <div className="min-h-screen bg-stone-50 flex flex-col">
      <header className="border-b border-stone-100">
        <div className="container-width flex items-center justify-between h-16">
          <Link href="/">
            <span className="text-lg font-medium text-stone-800">103Legacy</span>
          </Link>
          
          <div className="flex items-center gap-2">
            {[1, 2, 3].map((num) => (
              <div 
                key={num}
                className={`w-2 h-2 rounded-full transition-colors ${
                  num <= stepNumber ? "bg-stone-800" : "bg-stone-200"
                }`}
              />
            ))}
          </div>

          <Link href="/">
            <Button variant="ghost" size="sm" className="text-stone-500 hover:text-stone-800">Cancel</Button>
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
                      <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-stone-100 flex items-center justify-center">
                        <Heart className="w-7 h-7 text-stone-600" />
                      </div>
                      <p className="text-sm text-stone-400 mb-2">Step 1 of 3</p>
                      <h1 className="text-3xl sm:text-4xl font-medium text-stone-800">Who is this for?</h1>
                      <p className="text-stone-500 mt-3">The person who will receive this video gift</p>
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
                              className="h-14 text-lg text-center border border-stone-200 bg-white rounded-xl focus:border-stone-400 focus:ring-0"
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
                      className="w-full h-14 rounded-full bg-stone-800 hover:bg-stone-700 text-white"
                      disabled={!canProceedFromRecipient}
                      onClick={nextStep}
                      data-testid="button-next-recipient"
                    >
                      Continue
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
                      <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-stone-100 flex items-center justify-center">
                        <Gift className="w-7 h-7 text-stone-600" />
                      </div>
                      <p className="text-sm text-stone-400 mb-2">Step 2 of 3</p>
                      <h1 className="text-3xl sm:text-4xl font-medium text-stone-800">What's the occasion?</h1>
                      <p className="text-stone-500 mt-3">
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
                                  className={`p-3 rounded-xl border text-sm font-medium transition-all ${
                                    field.value === occasion
                                      ? "border-stone-800 bg-stone-800 text-white"
                                      : "border-stone-200 text-stone-600 hover:border-stone-400 bg-white"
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
                        className="h-14 px-6 rounded-full border-stone-200 text-stone-600 hover:bg-stone-50"
                        onClick={prevStep}
                      >
                        <ArrowLeft className="w-4 h-4" />
                      </Button>
                      <Button
                        type="button"
                        size="lg"
                        className="flex-1 h-14 rounded-full bg-stone-800 hover:bg-stone-700 text-white"
                        disabled={!canProceedFromOccasion}
                        onClick={nextStep}
                        data-testid="button-next-occasion"
                      >
                        Continue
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
                      <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-stone-100 flex items-center justify-center">
                        <CalendarIcon className="w-7 h-7 text-stone-600" />
                      </div>
                      <p className="text-sm text-stone-400 mb-2">Step 3 of 3</p>
                      <h1 className="text-3xl sm:text-4xl font-medium text-stone-800">When do you need it?</h1>
                      <p className="text-stone-500 mt-3">
                        {recipientName}'s {occasionType} Gift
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
                                  className="w-full h-14 text-lg border border-stone-200 bg-white rounded-xl justify-start pl-4 text-stone-600 hover:bg-stone-50"
                                  data-testid="input-deadline"
                                >
                                  <CalendarIcon className="mr-3 h-5 w-5 text-stone-400" />
                                  {field.value ? (
                                    format(new Date(field.value), "MMMM d, yyyy")
                                  ) : (
                                    <span className="text-stone-400">Pick a date</span>
                                  )}
                                </Button>
                              </FormControl>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0" align="center">
                              <Calendar
                                mode="single"
                                selected={field.value ? new Date(field.value) : undefined}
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

                    <p className="text-sm text-stone-400 text-center">
                      Contributors will be reminded to submit before this date
                    </p>

                    <div className="flex gap-3">
                      <Button
                        type="button"
                        variant="outline"
                        size="lg"
                        className="h-14 px-6 rounded-full border-stone-200 text-stone-600 hover:bg-stone-50"
                        onClick={prevStep}
                      >
                        <ArrowLeft className="w-4 h-4" />
                      </Button>
                      <Button
                        type="submit"
                        size="lg"
                        className="flex-1 h-14 rounded-full bg-stone-800 hover:bg-stone-700 text-white"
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

      <footer className="py-4 text-center text-sm text-stone-400 border-t border-stone-100">
        <p>Questions? <a href="mailto:support@103legacy.com" className="underline hover:text-stone-600">support@103legacy.com</a></p>
      </footer>
    </div>
  );
}
