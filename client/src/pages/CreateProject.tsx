import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertProjectSchema } from "@shared/schema";
import { useCreateProject } from "@/hooks/use-projects";
import { useLocation, Link } from "wouter";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import { 
  Loader2, Cake, Heart, GraduationCap, PartyPopper, Gift, Briefcase, 
  Calendar, Mail, User, MessageSquare, Sparkles, Play, Users, ChevronLeft,
  Palette, Music, ImageIcon, Settings, Eye
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";
import logoUrl from "@assets/logo.png";

const formSchema = insertProjectSchema.extend({
  ownerEmail: z.string().email("Please enter a valid email"),
  recipientFullName: z.string().min(2, "Recipient name is required"),
  occasionType: z.string().min(2, "Please select an occasion"),
  occasionDate: z.string().optional(),
  message: z.string().optional(),
});

const occasions = [
  { id: "Birthday", label: "Birthday", icon: Cake, color: "bg-pink-500" },
  { id: "Anniversary", label: "Anniversary", icon: Heart, color: "bg-red-500" },
  { id: "Graduation", label: "Graduation", icon: GraduationCap, color: "bg-blue-500" },
  { id: "Retirement", label: "Retirement", icon: PartyPopper, color: "bg-orange-500" },
  { id: "Wedding", label: "Wedding", icon: Gift, color: "bg-purple-500" },
  { id: "Corporate", label: "Corporate", icon: Briefcase, color: "bg-green-500" },
];

const themes = [
  { id: "warm", name: "Warm Sunset", gradient: "from-orange-400 via-pink-500 to-purple-600", preview: "bg-gradient-to-br from-orange-300 via-pink-400 to-purple-500" },
  { id: "ocean", name: "Ocean Breeze", gradient: "from-cyan-400 via-blue-500 to-indigo-600", preview: "bg-gradient-to-br from-cyan-300 via-blue-400 to-indigo-500" },
  { id: "forest", name: "Forest Calm", gradient: "from-green-400 via-teal-500 to-cyan-600", preview: "bg-gradient-to-br from-green-300 via-teal-400 to-cyan-500" },
  { id: "berry", name: "Berry Bliss", gradient: "from-pink-400 via-rose-500 to-red-600", preview: "bg-gradient-to-br from-pink-300 via-rose-400 to-red-500" },
  { id: "golden", name: "Golden Hour", gradient: "from-yellow-400 via-orange-500 to-red-600", preview: "bg-gradient-to-br from-yellow-300 via-orange-400 to-red-500" },
  { id: "midnight", name: "Midnight", gradient: "from-slate-700 via-purple-800 to-slate-900", preview: "bg-gradient-to-br from-slate-600 via-purple-700 to-slate-800" },
];

export default function CreateProject() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const createProject = useCreateProject();
  const [selectedTheme, setSelectedTheme] = useState(themes[0]);
  const [step, setStep] = useState(1);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      recipientFullName: "",
      occasionType: "",
      ownerEmail: "",
      occasionDate: "",
      message: "",
    },
  });

  const recipientName = form.watch("recipientFullName") || "Someone Special";
  const selectedOccasion = form.watch("occasionType");
  const occasionIcon = occasions.find(o => o.id === selectedOccasion);

  async function onSubmit(values: z.infer<typeof formSchema>) {
    try {
      const project = await createProject.mutateAsync(values);
      toast({
        title: "Project created!",
        description: "Redirecting to your dashboard...",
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

  return (
    <div className={`min-h-screen bg-gradient-to-br ${selectedTheme.gradient} transition-all duration-700`}>
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-white/10 rounded-full blur-3xl animate-pulse" />
        <div className="absolute top-1/2 -left-20 w-60 h-60 bg-white/10 rounded-full blur-3xl animate-pulse" style={{ animationDelay: "1s" }} />
        <div className="absolute bottom-20 right-1/4 w-40 h-40 bg-white/10 rounded-full blur-3xl animate-pulse" style={{ animationDelay: "2s" }} />
      </div>

      <header className="relative z-10 flex items-center justify-between px-6 py-4">
        <Link href="/">
          <Button variant="ghost" size="sm" className="text-white/80 hover:text-white hover:bg-white/10" data-testid="button-back">
            <ChevronLeft className="w-4 h-4 mr-1" />
            Back
          </Button>
        </Link>
        <img src={logoUrl} alt="103Legacy" className="h-6 brightness-0 invert opacity-90" />
        <div className="w-20" />
      </header>

      <div className="relative z-10 container-width py-8">
        <div className="grid lg:grid-cols-[1fr,400px] gap-8 items-start">
          <div className="bg-white/95 dark:bg-zinc-900/95 backdrop-blur-xl rounded-2xl shadow-2xl overflow-hidden">
            <div className="p-8">
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
                  <FormField
                    control={form.control}
                    name="recipientFullName"
                    render={({ field }) => (
                      <FormItem>
                        <FormControl>
                          <input
                            {...field}
                            placeholder="Who is this for?"
                            className="w-full text-3xl sm:text-4xl font-bold bg-transparent border-none outline-none placeholder:text-muted-foreground/50 text-foreground"
                            data-testid="input-recipient-name"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div>
                    <p className="text-sm font-medium text-muted-foreground mb-3">Pick an occasion</p>
                    <div className="flex flex-wrap gap-2">
                      {occasions.map((occasion) => {
                        const isSelected = selectedOccasion === occasion.id;
                        return (
                          <button
                            key={occasion.id}
                            type="button"
                            onClick={() => form.setValue("occasionType", occasion.id)}
                            className={`
                              inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all
                              ${isSelected 
                                ? `${occasion.color} text-white shadow-lg scale-105` 
                                : "bg-muted hover:bg-muted/80 text-foreground"
                              }
                            `}
                            data-testid={`button-occasion-${occasion.id.toLowerCase()}`}
                          >
                            <occasion.icon className="w-4 h-4" />
                            {occasion.label}
                          </button>
                        );
                      })}
                    </div>
                    {form.formState.errors.occasionType && (
                      <p className="text-sm text-destructive mt-2">{form.formState.errors.occasionType.message}</p>
                    )}
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="occasionDate"
                      render={({ field }) => (
                        <FormItem>
                          <div className="flex items-center gap-3 p-4 rounded-xl bg-muted/50 border border-border/50">
                            <Calendar className="w-5 h-5 text-muted-foreground" />
                            <div className="flex-1">
                              <p className="text-xs text-muted-foreground mb-1">Event Date</p>
                              <FormControl>
                                <Input 
                                  type="date" 
                                  {...field} 
                                  className="h-8 p-0 border-none bg-transparent text-base font-medium" 
                                  data-testid="input-date"
                                />
                              </FormControl>
                            </div>
                          </div>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="ownerEmail"
                      render={({ field }) => (
                        <FormItem>
                          <div className="flex items-center gap-3 p-4 rounded-xl bg-muted/50 border border-border/50">
                            <Mail className="w-5 h-5 text-muted-foreground" />
                            <div className="flex-1">
                              <p className="text-xs text-muted-foreground mb-1">Your Email</p>
                              <FormControl>
                                <Input 
                                  type="email" 
                                  placeholder="you@example.com"
                                  {...field} 
                                  className="h-8 p-0 border-none bg-transparent text-base font-medium placeholder:text-muted-foreground/50" 
                                  data-testid="input-email"
                                />
                              </FormControl>
                            </div>
                          </div>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="message"
                    render={({ field }) => (
                      <FormItem>
                        <div className="flex items-start gap-3 p-4 rounded-xl bg-muted/50 border border-border/50">
                          <MessageSquare className="w-5 h-5 text-muted-foreground mt-0.5" />
                          <div className="flex-1">
                            <p className="text-xs text-muted-foreground mb-1">Message for contributors (optional)</p>
                            <FormControl>
                              <Textarea 
                                placeholder="Tell your friends what to include in their videos..."
                                {...field} 
                                className="min-h-[80px] p-0 border-none bg-transparent text-base resize-none placeholder:text-muted-foreground/50" 
                                data-testid="input-message"
                              />
                            </FormControl>
                          </div>
                        </div>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="text-sm text-muted-foreground">Quick add:</span>
                    <button type="button" className="feature-pill text-xs">
                      <Music className="w-3 h-3" />
                      Music Preference
                    </button>
                    <button type="button" className="feature-pill text-xs">
                      <ImageIcon className="w-3 h-3" />
                      Add Photo
                    </button>
                    <button type="button" className="feature-pill text-xs">
                      <Users className="w-3 h-3" />
                      Invite List
                    </button>
                  </div>

                  <div className="pt-4 border-t border-border/50">
                    <Button 
                      type="submit" 
                      size="lg"
                      className="w-full sm:w-auto h-12 px-8 text-base btn-accent-gradient rounded-full font-semibold"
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
                          <Sparkles className="mr-2 h-5 w-5" />
                          Create Video Project
                        </>
                      )}
                    </Button>
                  </div>
                </form>
              </Form>
            </div>
          </div>

          <div className="hidden lg:block space-y-4">
            <motion.div 
              className={`rounded-2xl overflow-hidden shadow-2xl bg-gradient-to-br ${selectedTheme.preview} p-1`}
              layout
              transition={{ duration: 0.3 }}
            >
              <div className="bg-white/90 dark:bg-zinc-900/90 backdrop-blur rounded-xl p-6">
                <div className="text-center mb-6">
                  {occasionIcon && (
                    <div className={`w-16 h-16 mx-auto rounded-full ${occasionIcon.color} flex items-center justify-center mb-4 shadow-lg`}>
                      <occasionIcon.icon className="w-8 h-8 text-white" />
                    </div>
                  )}
                  <h3 className="text-2xl font-bold mb-1">{recipientName}'s</h3>
                  <p className="text-muted-foreground">{selectedOccasion || "Special Occasion"} Video</p>
                </div>

                <div className={`aspect-video rounded-xl bg-gradient-to-br ${selectedTheme.preview} flex items-center justify-center mb-4 shadow-inner`}>
                  <div className="w-16 h-16 rounded-full bg-white/30 backdrop-blur flex items-center justify-center">
                    <Play className="w-8 h-8 text-white fill-white" />
                  </div>
                </div>

                <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                  <Users className="w-4 h-4" />
                  <span>0 videos collected</span>
                </div>
              </div>
            </motion.div>

            <div className="bg-white/90 dark:bg-zinc-900/90 backdrop-blur-xl rounded-xl p-4 shadow-lg">
              <p className="text-xs font-medium text-muted-foreground mb-3 flex items-center gap-2">
                <Palette className="w-3 h-3" />
                Choose a theme
              </p>
              <div className="grid grid-cols-6 gap-2">
                {themes.map((theme) => (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => setSelectedTheme(theme)}
                    className={`
                      aspect-square rounded-lg bg-gradient-to-br ${theme.gradient} transition-all
                      ${selectedTheme.id === theme.id ? "ring-2 ring-white ring-offset-2 scale-110" : "hover:scale-105"}
                    `}
                    title={theme.name}
                    data-testid={`button-theme-${theme.id}`}
                  />
                ))}
              </div>
            </div>

            <div className="flex gap-2">
              <Button variant="outline" size="sm" className="flex-1 bg-white/90 hover:bg-white border-white/50">
                <Settings className="w-4 h-4 mr-2" />
                Settings
              </Button>
              <Button variant="outline" size="sm" className="flex-1 bg-white/90 hover:bg-white border-white/50">
                <Eye className="w-4 h-4 mr-2" />
                Preview
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
