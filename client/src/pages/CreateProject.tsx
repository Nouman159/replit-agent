import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertProjectSchema } from "@shared/schema";
import { useCreateProject } from "@/hooks/use-projects";
import { useLocation, Link } from "wouter";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import { 
  Loader2, Cake, Heart, GraduationCap, PartyPopper, Gift, Briefcase, 
  Calendar, ArrowRight, ArrowLeft, Check
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";

const formSchema = insertProjectSchema.extend({
  ownerEmail: z.string().email("Please enter a valid email"),
  recipientFullName: z.string().min(2, "Recipient name is required"),
  occasionType: z.string().min(2, "Please select an occasion"),
  occasionDate: z.string().optional(),
  deliveryDeadline: z.string().optional(),
});

const occasions = [
  { id: "Birthday", label: "Birthday", icon: Cake },
  { id: "Anniversary", label: "Anniversary", icon: Heart },
  { id: "Graduation", label: "Graduation", icon: GraduationCap },
  { id: "Retirement", label: "Retirement", icon: PartyPopper },
  { id: "Wedding", label: "Wedding", icon: Gift },
  { id: "Corporate", label: "Corporate Event", icon: Briefcase },
];

type Step = "recipient" | "occasion" | "deadline" | "email";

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
    },
  });

  const recipientName = form.watch("recipientFullName");
  const selectedOccasion = form.watch("occasionType");
  const deliveryDate = form.watch("deliveryDeadline");

  const canProceedFromRecipient = recipientName && recipientName.trim().length >= 2;
  const canProceedFromOccasion = selectedOccasion && selectedOccasion.length >= 2;

  const nextStep = () => {
    if (step === "recipient" && canProceedFromRecipient) {
      setStep("occasion");
    } else if (step === "occasion" && canProceedFromOccasion) {
      setStep("deadline");
    } else if (step === "deadline") {
      setStep("email");
    }
  };

  const prevStep = () => {
    if (step === "occasion") setStep("recipient");
    else if (step === "deadline") setStep("occasion");
    else if (step === "email") setStep("deadline");
  };

  async function onSubmit(values: z.infer<typeof formSchema>) {
    try {
      const project = await createProject.mutateAsync(values);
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

  const stepNumber = step === "recipient" ? 1 : step === "occasion" ? 2 : step === "deadline" ? 3 : 4;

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
                      <p className="text-sm text-muted-foreground mb-2">Step 1 of 4</p>
                      <h1 className="text-3xl sm:text-4xl font-bold">Who is this for?</h1>
                    </div>

                    <FormField
                      control={form.control}
                      name="recipientFullName"
                      render={({ field }) => (
                        <FormItem>
                          <FormControl>
                            <Input
                              {...field}
                              placeholder="Enter their name"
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
                    className="space-y-8"
                  >
                    <div className="text-center">
                      <p className="text-sm text-muted-foreground mb-2">Step 2 of 4</p>
                      <h1 className="text-3xl sm:text-4xl font-bold">What's the occasion?</h1>
                      <p className="text-muted-foreground mt-2">For {recipientName}</p>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      {occasions.map((occasion) => {
                        const isSelected = selectedOccasion === occasion.id;
                        return (
                          <button
                            key={occasion.id}
                            type="button"
                            onClick={() => form.setValue("occasionType", occasion.id)}
                            className={`
                              flex flex-col items-center gap-3 p-5 rounded-xl border-2 transition-all
                              ${isSelected 
                                ? "border-foreground bg-foreground text-background" 
                                : "border-border hover:border-foreground/50 bg-background"
                              }
                            `}
                            data-testid={`button-occasion-${occasion.id.toLowerCase()}`}
                          >
                            <occasion.icon className="w-6 h-6" />
                            <span className="font-medium text-sm">{occasion.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {form.formState.errors.occasionType && (
                      <p className="text-sm text-destructive text-center">{form.formState.errors.occasionType.message}</p>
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

                {step === "deadline" && (
                  <motion.div
                    key="deadline"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="space-y-8"
                  >
                    <div className="text-center">
                      <p className="text-sm text-muted-foreground mb-2">Step 3 of 4</p>
                      <h1 className="text-3xl sm:text-4xl font-bold">When do you need it?</h1>
                      <p className="text-muted-foreground mt-2">
                        {recipientName}'s {selectedOccasion}
                      </p>
                    </div>

                    <FormField
                      control={form.control}
                      name="deliveryDeadline"
                      render={({ field }) => (
                        <FormItem>
                          <FormControl>
                            <div className="relative">
                              <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                              <Input
                                type="date"
                                {...field}
                                className="h-14 text-lg text-center pl-12 border-2 rounded-xl"
                                data-testid="input-deadline"
                              />
                            </div>
                          </FormControl>
                          <FormMessage className="text-center" />
                        </FormItem>
                      )}
                    />

                    <p className="text-sm text-muted-foreground text-center">
                      Leave blank if you're not sure yet. You can set this later.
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
                        onClick={nextStep}
                        data-testid="button-next-deadline"
                      >
                        Continue
                        <ArrowRight className="ml-2 w-4 h-4" />
                      </Button>
                    </div>
                  </motion.div>
                )}

                {step === "email" && (
                  <motion.div
                    key="email"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="space-y-8"
                  >
                    <div className="text-center">
                      <p className="text-sm text-muted-foreground mb-2">Step 4 of 4</p>
                      <h1 className="text-3xl sm:text-4xl font-bold">Almost done!</h1>
                      <p className="text-muted-foreground mt-2">
                        Enter your email to manage your project
                      </p>
                    </div>

                    <div className="bg-muted/30 rounded-xl p-4 space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Recipient</span>
                        <span className="font-medium">{recipientName}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Occasion</span>
                        <span className="font-medium">{selectedOccasion}</span>
                      </div>
                      {deliveryDate && (
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Deadline</span>
                          <span className="font-medium">{new Date(deliveryDate).toLocaleDateString()}</span>
                        </div>
                      )}
                    </div>

                    <FormField
                      control={form.control}
                      name="ownerEmail"
                      render={({ field }) => (
                        <FormItem>
                          <FormControl>
                            <Input
                              type="email"
                              {...field}
                              placeholder="your@email.com"
                              className="h-14 text-lg text-center border-2 rounded-xl"
                              data-testid="input-email"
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
                        type="submit"
                        size="lg"
                        className="flex-1 h-14 btn-primary-solid rounded-xl"
                        disabled={createProject.isPending}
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
