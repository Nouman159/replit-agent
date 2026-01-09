import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { 
  MessageSquare, Shield, Bell, Users, Clock, 
  ChevronRight, ChevronLeft, Sparkles, X, Plus, Trash2,
  Check, Heart, Lock
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface SmsGroupSetupProps {
  projectId: string;
  recipientName: string;
  onClose: () => void;
  onComplete: (members: { name: string; phone: string }[]) => void;
}

interface GroupMember {
  name: string;
  phone: string;
}

const explainerSlides = [
  {
    icon: MessageSquare,
    title: "AI-Powered Group Texts",
    description: "We'll create a smart group text that keeps everyone in the loop. No app downloads, no group chats to manage — just gentle, friendly nudges.",
    highlight: "One link. Zero hassle."
  },
  {
    icon: Bell,
    title: "Automatic Updates",
    description: "When someone records their video, the group gets a friendly update: \"3 of 7 friends have recorded!\" This creates gentle FOMO that motivates others to participate.",
    highlight: "No more chasing people down."
  },
  {
    icon: Clock,
    title: "Deadline Reminders",
    description: "As the deadline approaches, we send tasteful reminders so no one misses out. You'll never have to be the nagging friend again.",
    highlight: "Set it and forget it."
  },
  {
    icon: Shield,
    title: "Privacy First",
    description: "Phone numbers are only used for this project. We never share, sell, or use them for marketing. Anyone can opt out at any time by replying STOP.",
    highlight: "Your friends' trust matters to us."
  }
];

export function SmsGroupSetup({ projectId, recipientName, onClose, onComplete }: SmsGroupSetupProps) {
  const [step, setStep] = useState<"explainer" | "add-members">("explainer");
  const [currentSlide, setCurrentSlide] = useState(0);
  const [members, setMembers] = useState<GroupMember[]>([{ name: "", phone: "" }]);
  const { toast } = useToast();

  const addMember = () => {
    setMembers([...members, { name: "", phone: "" }]);
  };

  const removeMember = (index: number) => {
    if (members.length > 1) {
      setMembers(members.filter((_, i) => i !== index));
    }
  };

  const updateMember = (index: number, field: "name" | "phone", value: string) => {
    const updated = [...members];
    updated[index][field] = value;
    setMembers(updated);
  };

  const formatPhone = (value: string) => {
    const digits = value.replace(/\D/g, "");
    if (digits.length <= 3) return digits;
    if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6, 10)}`;
  };

  const handlePhoneChange = (index: number, value: string) => {
    const formatted = formatPhone(value);
    updateMember(index, "phone", formatted);
  };

  const handleSubmit = () => {
    const validMembers = members.filter(m => m.name.trim() && m.phone.replace(/\D/g, "").length >= 10);
    if (validMembers.length === 0) {
      toast({ title: "Add at least one person", description: "Enter a name and phone number to continue.", variant: "destructive" });
      return;
    }
    onComplete(validMembers);
  };

  const nextSlide = () => {
    if (currentSlide < explainerSlides.length - 1) {
      setCurrentSlide(currentSlide + 1);
    } else {
      setStep("add-members");
    }
  };

  const prevSlide = () => {
    if (currentSlide > 0) {
      setCurrentSlide(currentSlide - 1);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <motion.div
        className="w-full max-w-lg bg-background rounded-2xl shadow-2xl overflow-hidden"
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
      >
        <div className="relative">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 z-10 p-2 rounded-full bg-black/20 hover:bg-black/30 transition-colors"
            data-testid="button-close-sms-setup"
          >
            <X className="w-5 h-5 text-white" />
          </button>
          
          <div className="bg-gradient-to-br from-[#C9A36A] to-[#A8864A] p-6 pb-8 text-white">
            <div className="flex items-center gap-2 mb-3">
              <Sparkles className="w-5 h-5" />
              <span className="text-sm font-medium uppercase tracking-wide opacity-90">
                {step === "explainer" ? "How It Works" : "Add Your Group"}
              </span>
            </div>
            <h2 className="text-2xl font-bold">
              {step === "explainer" ? "Smart Group Messaging" : `Collect videos for ${recipientName}`}
            </h2>
          </div>

          <AnimatePresence mode="wait">
            {step === "explainer" ? (
              <motion.div
                key="explainer"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="p-6"
              >
                <AnimatePresence mode="wait">
                  <motion.div
                    key={currentSlide}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="min-h-[200px]"
                  >
                    <div className="flex items-start gap-4 mb-4">
                      <div className="w-12 h-12 rounded-full gold-bg flex items-center justify-center flex-shrink-0">
                        {(() => {
                          const Icon = explainerSlides[currentSlide].icon;
                          return <Icon className="w-6 h-6 text-white" />;
                        })()}
                      </div>
                      <div>
                        <h3 className="text-xl font-semibold mb-2">
                          {explainerSlides[currentSlide].title}
                        </h3>
                        <p className="text-muted-foreground leading-relaxed">
                          {explainerSlides[currentSlide].description}
                        </p>
                      </div>
                    </div>
                    <div className="bg-muted/50 rounded-xl p-4 border border-border/50">
                      <div className="flex items-center gap-2">
                        <Check className="w-5 h-5 gold-accent" />
                        <span className="font-medium">{explainerSlides[currentSlide].highlight}</span>
                      </div>
                    </div>
                  </motion.div>
                </AnimatePresence>

                <div className="flex items-center justify-center gap-2 my-6">
                  {explainerSlides.map((_, index) => (
                    <button
                      key={index}
                      onClick={() => setCurrentSlide(index)}
                      className={`w-2 h-2 rounded-full transition-all ${
                        index === currentSlide ? "w-6 gold-bg" : "bg-muted-foreground/30"
                      }`}
                      data-testid={`slide-indicator-${index}`}
                    />
                  ))}
                </div>

                <div className="flex gap-3">
                  <Button
                    variant="outline"
                    onClick={prevSlide}
                    disabled={currentSlide === 0}
                    className="flex-1"
                    data-testid="button-prev-slide"
                  >
                    <ChevronLeft className="w-4 h-4 mr-2" />
                    Back
                  </Button>
                  <Button
                    className="flex-1 btn-primary-solid"
                    onClick={nextSlide}
                    data-testid="button-next-slide"
                  >
                    {currentSlide === explainerSlides.length - 1 ? (
                      <>
                        Get Started
                        <ChevronRight className="w-4 h-4 ml-2" />
                      </>
                    ) : (
                      <>
                        Next
                        <ChevronRight className="w-4 h-4 ml-2" />
                      </>
                    )}
                  </Button>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="add-members"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="p-6"
              >
                <p className="text-muted-foreground mb-4">
                  Add the friends and family you want to invite. They'll receive a text with the video link and updates.
                </p>

                <div className="space-y-3 max-h-[280px] overflow-y-auto pr-2">
                  {members.map((member, index) => (
                    <motion.div
                      key={index}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex gap-2 items-start"
                    >
                      <div className="flex-1 grid grid-cols-2 gap-2">
                        <Input
                          placeholder="Name"
                          value={member.name}
                          onChange={(e) => updateMember(index, "name", e.target.value)}
                          data-testid={`input-member-name-${index}`}
                        />
                        <Input
                          placeholder="(555) 123-4567"
                          value={member.phone}
                          onChange={(e) => handlePhoneChange(index, e.target.value)}
                          data-testid={`input-member-phone-${index}`}
                        />
                      </div>
                      {members.length > 1 && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => removeMember(index)}
                          className="text-muted-foreground hover:text-destructive"
                          data-testid={`button-remove-member-${index}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      )}
                    </motion.div>
                  ))}
                </div>

                <Button
                  variant="outline"
                  onClick={addMember}
                  className="w-full mt-3"
                  data-testid="button-add-member"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Add Another Person
                </Button>

                <div className="flex items-center gap-2 mt-4 p-3 rounded-lg bg-muted/50 border border-border/50">
                  <Lock className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                  <p className="text-xs text-muted-foreground">
                    Numbers are encrypted and only used for this project. Reply STOP to opt out.
                  </p>
                </div>

                <div className="flex gap-3 mt-4">
                  <Button
                    variant="outline"
                    onClick={() => setStep("explainer")}
                    className="flex-1"
                    data-testid="button-back-to-explainer"
                  >
                    <ChevronLeft className="w-4 h-4 mr-2" />
                    Back
                  </Button>
                  <Button
                    className="flex-1 btn-primary-solid"
                    onClick={handleSubmit}
                    data-testid="button-enable-sms"
                  >
                    <MessageSquare className="w-4 h-4 mr-2" />
                    Enable Group Texts
                  </Button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
}
