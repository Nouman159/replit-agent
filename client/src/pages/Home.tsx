import { useState, useRef, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { 
  ArrowRight, Video, Gift, Users, Star, Play, 
  Heart, Check, ChevronDown, ChevronUp,
  Clock, Sparkles, MessageSquare, Share2,
  Smartphone, Package
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/hooks/use-auth";
import CustomerReactionsSection from "@/components/CustomerReactionsSection";

const testimonials = [
  {
    quote: "My mom literally couldn't stop crying. 24 of her closest friends and family all recorded messages, and seeing them all together was pure magic.",
    author: "Sarah M.",
    occasion: "Mom's 60th Birthday",
    avatar: "S"
  },
  {
    quote: "I have zero editing skills and was dreading trying to compile videos from everyone. This made it SO easy. I just shared one link and everything was handled.",
    author: "Michael T.",
    occasion: "Dad's Retirement",
    avatar: "M"
  },
  {
    quote: "The video card is beautiful. It feels like a real keepsake, not just another digital file. Grandma watches it every single day.",
    author: "Jennifer K.",
    occasion: "Grandma's 80th",
    avatar: "J"
  },
  {
    quote: "Our whole family is spread across 4 countries. This was the only way we could all be 'together' for Dad's birthday. He said it was the most thoughtful gift ever.",
    author: "David R.",
    occasion: "Dad's 70th Birthday",
    avatar: "D"
  },
];

const features = [
  { 
    icon: Share2, 
    title: "One link for everyone", 
    desc: "Share a single link. Friends record from their phones — no app downloads, no accounts needed." 
  },
  { 
    icon: Smartphone, 
    title: "Phone-native recording", 
    desc: "Vertical videos that look great on any screen. Short, heartfelt messages from people who matter." 
  },
  { 
    icon: Video, 
    title: "Professional compilation", 
    desc: "We combine all videos into a beautiful montage. Add captions and music with Pro Edit." 
  },
  { 
    icon: Package, 
    title: "Premium keepsake card", 
    desc: "Beautiful linen card with embedded screen. A gift they can hold, not just another email." 
  },
  { 
    icon: Clock, 
    title: "Fast turnaround", 
    desc: "Ships approximately 2 days after your deadline. Rush options available when you need it." 
  },
  { 
    icon: MessageSquare, 
    title: "Real human support", 
    desc: "Text or email us anytime. We'll help make this the best gift you've ever given." 
  },
];

const faqs = [
  {
    q: "Do contributors need to download an app?",
    a: "No. Contributors just tap the link you share and can record or upload a video directly from their phone's browser. No app, no account required."
  },
  {
    q: "How long should each video be?",
    a: "We recommend 15–60 seconds per person. Short, heartfelt messages work best and keep the final compilation engaging."
  },
  {
    q: "How many people can contribute?",
    a: "As many as you want! Most projects average 15–30 contributors, but we've had compilations with 50+ videos."
  },
  {
    q: "How fast will I receive the card?",
    a: "Once all videos are in and your deadline passes, we compile within 24–48 hours and ship immediately. Most customers receive their card within 5–7 days total."
  },
  {
    q: "What if I need it sooner?",
    a: "We offer rush options! Contact us and we'll do everything we can to meet your timeline."
  },
  {
    q: "Can I preview before it ships?",
    a: "Yes! You'll receive a digital preview to approve before we load it onto the card and ship."
  },
];

const howItWorks = [
  {
    step: "1",
    icon: Gift,
    title: "Tell us about the recipient",
    desc: "Create your project in seconds. Choose the occasion and set a deadline for video collection."
  },
  {
    step: "2",
    icon: Users,
    title: "Invite friends & family",
    desc: "Share one simple link. Everyone records heartfelt messages from their phone — no app needed."
  },
  {
    step: "3",
    icon: Heart,
    title: "Receive your keepsake",
    desc: "We compile everything into a beautiful montage and ship a premium video card to your door."
  },
];

const occasions = [
  "Birthdays",
  "Retirements", 
  "Anniversaries",
  "Weddings",
  "Graduations",
  "New Baby",
  "Just Because"
];

export default function Home() {
  const [, setLocation] = useLocation();
  const { isAuthenticated, projects, isLoading: authLoading } = useAuth();
  const [expandedFaq, setExpandedFaq] = useState<number | null>(null);
  const pricingRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!authLoading && isAuthenticated && projects.length > 0) {
      if (projects.length > 1) {
        setLocation("/my-projects");
      } else {
        setLocation(`/p/${projects[0].id}`);
      }
    }
  }, [authLoading, isAuthenticated, projects, setLocation]);

  return (
    <div className="flex flex-col min-h-screen bg-[#F7F3ED] dark:bg-[#0B0B0B]">
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-[#F7F3ED]/95 dark:bg-[#0B0B0B]/95 backdrop-blur-md border-b border-[#0B0B0B]/5 dark:border-[#F7F3ED]/5">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex items-center justify-between h-16">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-[#C9A36A] flex items-center justify-center">
              <Heart className="w-4 h-4 text-white fill-white" />
            </div>
            <span className="text-xl font-semibold tracking-tight text-[#0B0B0B] dark:text-[#F7F3ED]" data-testid="logo-header">
              103Legacy
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/login">
              <Button 
                variant="ghost" 
                size="sm"
                className="text-[#0B0B0B] dark:text-[#F7F3ED]"
                data-testid="button-login-header"
              >
                Log In
              </Button>
            </Link>
            <Link href="/create">
              <Button 
                size="sm"
                className="bg-[#C9A36A] hover:bg-[#C9A36A]/90 text-white rounded-full px-5"
                data-testid="button-start-header"
              >
                Start Free
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative pt-28 pb-20 lg:pt-36 lg:pb-28 overflow-hidden">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#C9A36A]/10 border border-[#C9A36A]/20 mb-6">
                <Sparkles className="w-4 h-4 text-[#C9A36A]" />
                <span className="text-sm font-medium text-[#C9A36A]">
                  The gift that makes everyone cry happy tears
                </span>
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-[3.5rem] font-bold tracking-tight mb-6 leading-[1.1] text-[#0B0B0B] dark:text-[#F7F3ED]">
                Collect video messages. Create a keepsake they'll treasure forever.
              </h1>
              
              <p className="text-lg text-[#0B0B0B]/70 dark:text-[#F7F3ED]/70 mb-8 leading-relaxed max-w-lg">
                Gather heartfelt video messages from friends and family with one simple link. We compile them into a beautiful montage and deliver a premium video card.
              </p>
              
              <div className="flex flex-col sm:flex-row gap-4">
                <Link href="/create">
                  <Button 
                    size="lg" 
                    className="bg-[#0B0B0B] dark:bg-[#F7F3ED] text-[#F7F3ED] dark:text-[#0B0B0B] hover:bg-[#0B0B0B]/90 dark:hover:bg-[#F7F3ED]/90 h-14 px-8 text-base font-semibold rounded-full w-full sm:w-auto"
                    data-testid="button-get-started-hero"
                  >
                    Create Your Gift
                    <ArrowRight className="ml-2 w-5 h-5" />
                  </Button>
                </Link>
                <p className="text-sm text-[#0B0B0B]/50 dark:text-[#F7F3ED]/50 self-center">
                  Free to start. Pay when you're ready to ship.
                </p>
              </div>

              {/* Social proof */}
              <div className="mt-10 flex items-center gap-4">
                <div className="flex -space-x-2">
                  {["S", "M", "J", "D"].map((initial, i) => (
                    <div 
                      key={i}
                      className="w-10 h-10 rounded-full bg-[#C9A36A]/20 border-2 border-[#F7F3ED] dark:border-[#0B0B0B] flex items-center justify-center"
                    >
                      <span className="text-sm font-semibold text-[#C9A36A]">{initial}</span>
                    </div>
                  ))}
                </div>
                <div>
                  <div className="flex gap-0.5">
                    {[1,2,3,4,5].map(i => (
                      <Star key={i} className="w-4 h-4 text-[#C9A36A] fill-[#C9A36A]" />
                    ))}
                  </div>
                  <p className="text-sm text-[#0B0B0B]/60 dark:text-[#F7F3ED]/60 mt-0.5">
                    Loved by thousands of families
                  </p>
                </div>
              </div>
            </motion.div>

            {/* Hero Visual - Gift unwrapping concept */}
            <motion.div 
              className="relative"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6, delay: 0.2 }}
            >
              <div className="relative aspect-square max-w-md mx-auto">
                {/* Decorative background */}
                <div className="absolute inset-0 bg-gradient-to-br from-[#C9A36A]/20 to-[#C9A36A]/5 rounded-3xl" />
                
                {/* Main card visual */}
                <div className="absolute inset-4 bg-white dark:bg-[#1a1a1a] rounded-2xl shadow-2xl flex flex-col items-center justify-center p-8 border border-[#0B0B0B]/5 dark:border-[#F7F3ED]/10">
                  <div className="w-20 h-20 rounded-full bg-[#C9A36A] flex items-center justify-center mb-6 shadow-lg">
                    <Play className="w-8 h-8 text-white fill-white ml-1" />
                  </div>
                  <h3 className="text-xl font-semibold text-[#0B0B0B] dark:text-[#F7F3ED] mb-2 text-center">
                    For Mom's 60th Birthday
                  </h3>
                  <p className="text-[#0B0B0B]/60 dark:text-[#F7F3ED]/60 text-sm mb-6 text-center">
                    24 video messages from family
                  </p>
                  
                  {/* Video grid preview */}
                  <div className="grid grid-cols-4 gap-2 w-full max-w-xs">
                    {[1,2,3,4,5,6,7,8].map(i => (
                      <div 
                        key={i}
                        className="aspect-[3/4] rounded-lg bg-[#C9A36A]/10 flex items-center justify-center"
                      >
                        <Video className="w-4 h-4 text-[#C9A36A]/50" />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Floating badge */}
                <div className="absolute -bottom-2 -right-2 bg-[#C9A36A] text-white px-4 py-2 rounded-full shadow-lg text-sm font-medium flex items-center gap-2">
                  <Gift className="w-4 h-4" />
                  Ready to unwrap
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Occasions Bar */}
      <section className="py-8 bg-[#0B0B0B] dark:bg-[#F7F3ED]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-8">
            <span className="text-[#F7F3ED]/60 dark:text-[#0B0B0B]/60 text-sm font-medium">
              Perfect for
            </span>
            <div className="flex flex-wrap justify-center gap-3">
              {occasions.map((item, i) => (
                <span
                  key={i}
                  className="px-4 py-1.5 bg-[#F7F3ED]/10 dark:bg-[#0B0B0B]/10 text-[#F7F3ED] dark:text-[#0B0B0B] rounded-full text-sm"
                >
                  {item}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-20 bg-white dark:bg-[#111]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <motion.div 
            className="text-center mb-16"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-3xl sm:text-4xl font-bold mb-4 text-[#0B0B0B] dark:text-[#F7F3ED]">
              Simple as 1, 2, 3
            </h2>
            <p className="text-[#0B0B0B]/70 dark:text-[#F7F3ED]/70 max-w-xl mx-auto">
              No editing skills required. Create a meaningful gift in minutes.
            </p>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-8 lg:gap-12">
            {howItWorks.map((item, i) => (
              <motion.div
                key={i}
                className="text-center relative"
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.15 }}
              >
                {/* Connection line */}
                {i < 2 && (
                  <div className="hidden md:block absolute top-10 left-[60%] w-[80%] h-[2px] bg-gradient-to-r from-[#C9A36A]/40 to-[#C9A36A]/10" />
                )}
                
                <div className="w-20 h-20 mx-auto mb-6 rounded-2xl bg-[#C9A36A]/10 flex items-center justify-center relative">
                  <item.icon className="w-8 h-8 text-[#C9A36A]" />
                  <div className="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-[#C9A36A] flex items-center justify-center">
                    <span className="text-sm font-bold text-white">{item.step}</span>
                  </div>
                </div>
                <h3 className="text-lg font-semibold mb-3 text-[#0B0B0B] dark:text-[#F7F3ED]">{item.title}</h3>
                <p className="text-sm text-[#0B0B0B]/70 dark:text-[#F7F3ED]/70 leading-relaxed max-w-xs mx-auto">{item.desc}</p>
              </motion.div>
            ))}
          </div>

          <motion.div 
            className="text-center mt-14"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <Link href="/create">
              <Button 
                size="lg" 
                className="bg-[#C9A36A] hover:bg-[#C9A36A]/90 text-white h-14 px-10 text-base font-semibold rounded-full"
                data-testid="button-start-creating"
              >
                Start Creating — It's Free
                <ArrowRight className="ml-2 w-4 h-4" />
              </Button>
            </Link>
          </motion.div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="py-20 bg-[#F7F3ED] dark:bg-[#0B0B0B]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <motion.div 
            className="text-center mb-16"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-3xl sm:text-4xl font-bold mb-4 text-[#0B0B0B] dark:text-[#F7F3ED]">
              Stories that warm our hearts
            </h2>
            <p className="text-[#0B0B0B]/70 dark:text-[#F7F3ED]/70 max-w-xl mx-auto">
              See why families trust us with their most meaningful moments.
            </p>
          </motion.div>

          <div className="grid md:grid-cols-2 gap-6">
            {testimonials.map((item, i) => (
              <motion.div
                key={i}
                className="bg-white dark:bg-[#1a1a1a] rounded-2xl p-6 md:p-8 border border-[#C9A36A]/10"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                data-testid={`testimonial-${i}`}
              >
                <div className="flex gap-1 mb-4">
                  {[1,2,3,4,5].map(j => (
                    <Star key={j} className="w-4 h-4 text-[#C9A36A] fill-[#C9A36A]" />
                  ))}
                </div>
                <p className="text-[#0B0B0B] dark:text-[#F7F3ED] mb-6 leading-relaxed">
                  "{item.quote}"
                </p>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[#C9A36A] flex items-center justify-center">
                    <span className="text-sm font-semibold text-white">{item.avatar}</span>
                  </div>
                  <div>
                    <p className="font-semibold text-sm text-[#0B0B0B] dark:text-[#F7F3ED]">{item.author}</p>
                    <p className="text-xs text-[#C9A36A]">{item.occasion}</p>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Customer Reactions */}
      <CustomerReactionsSection />

      {/* Features */}
      <section className="py-20 bg-white dark:bg-[#111]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <motion.div 
            className="text-center mb-16"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-3xl sm:text-4xl font-bold mb-4 text-[#0B0B0B] dark:text-[#F7F3ED]">
              Everything you need, nothing you don't
            </h2>
            <p className="text-[#0B0B0B]/70 dark:text-[#F7F3ED]/70 max-w-xl mx-auto">
              We handle the hard parts so you can focus on what matters — the people.
            </p>
          </motion.div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((item, i) => (
              <motion.div
                key={i}
                className="bg-[#F7F3ED] dark:bg-[#1a1a1a] rounded-2xl p-6 border border-[#0B0B0B]/5 dark:border-[#F7F3ED]/10"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.08 }}
              >
                <div className="w-12 h-12 rounded-xl bg-[#C9A36A] flex items-center justify-center mb-4">
                  <item.icon className="w-6 h-6 text-white" />
                </div>
                <h3 className="font-semibold mb-2 text-[#0B0B0B] dark:text-[#F7F3ED]">{item.title}</h3>
                <p className="text-sm text-[#0B0B0B]/70 dark:text-[#F7F3ED]/70 leading-relaxed">{item.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section ref={pricingRef} className="py-20 bg-[#F7F3ED] dark:bg-[#0B0B0B]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <motion.div 
            className="text-center mb-16"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-3xl sm:text-4xl font-bold mb-4 text-[#0B0B0B] dark:text-[#F7F3ED]">
              Transparent pricing
            </h2>
            <p className="text-[#0B0B0B]/70 dark:text-[#F7F3ED]/70 max-w-xl mx-auto">
              Start free. Only pay when you're ready to receive your keepsake.
            </p>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-6 max-w-5xl mx-auto">
            {/* Standard */}
            <motion.div
              className="bg-white dark:bg-[#1a1a1a] rounded-3xl p-6 border border-[#0B0B0B]/5 dark:border-[#F7F3ED]/10"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
            >
              <div className="mb-4">
                <h3 className="text-lg font-bold mb-1 text-[#0B0B0B] dark:text-[#F7F3ED]">Standard</h3>
                <p className="text-[#0B0B0B]/60 dark:text-[#F7F3ED]/60 text-xs">Digital montage</p>
              </div>
              <div className="mb-6">
                <span className="text-4xl font-bold text-[#0B0B0B] dark:text-[#F7F3ED]">$20</span>
              </div>
              <ul className="space-y-3 mb-6">
                {[
                  "Vertical video montage",
                  "Unlimited contributors",
                  "Digital download",
                  "Basic transitions"
                ].map((item, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-[#0B0B0B]/80 dark:text-[#F7F3ED]/80">
                    <Check className="w-4 h-4 text-[#C9A36A] flex-shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <Link href="/create" className="block">
                <Button 
                  size="lg" 
                  variant="outline"
                  className="w-full h-12 font-semibold rounded-full border-[#0B0B0B] dark:border-[#F7F3ED] text-[#0B0B0B] dark:text-[#F7F3ED]"
                  data-testid="button-start-standard"
                >
                  Start Free
                </Button>
              </Link>
            </motion.div>

            {/* Pro Edit */}
            <motion.div
              className="bg-white dark:bg-[#1a1a1a] rounded-3xl p-6 border-2 border-[#C9A36A] relative"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
            >
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-[#C9A36A] text-white text-xs font-bold px-3 py-1 rounded-full">
                POPULAR
              </div>
              <div className="mb-4">
                <h3 className="text-lg font-bold mb-1 text-[#0B0B0B] dark:text-[#F7F3ED]">Pro Edit</h3>
                <p className="text-[#0B0B0B]/60 dark:text-[#F7F3ED]/60 text-xs">Professional polish</p>
              </div>
              <div className="mb-6">
                <span className="text-4xl font-bold text-[#0B0B0B] dark:text-[#F7F3ED]">$35</span>
              </div>
              <ul className="space-y-3 mb-6">
                {[
                  "Everything in Standard",
                  "Professional captions",
                  "Background music",
                  "Smooth transitions",
                  "Color correction"
                ].map((item, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-[#0B0B0B]/80 dark:text-[#F7F3ED]/80">
                    <Check className="w-4 h-4 text-[#C9A36A] flex-shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <Link href="/create" className="block">
                <Button 
                  size="lg" 
                  className="w-full bg-[#C9A36A] hover:bg-[#C9A36A]/90 text-white h-12 font-semibold rounded-full"
                  data-testid="button-start-pro"
                >
                  Start Free
                </Button>
              </Link>
            </motion.div>

            {/* Video Card */}
            <motion.div
              className="bg-[#0B0B0B] dark:bg-[#F7F3ED] rounded-3xl p-6 relative overflow-hidden"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.2 }}
            >
              <div className="mb-4">
                <h3 className="text-lg font-bold mb-1 text-[#F7F3ED] dark:text-[#0B0B0B]">Video Card</h3>
                <p className="text-[#F7F3ED]/60 dark:text-[#0B0B0B]/60 text-xs">Premium keepsake</p>
              </div>
              <div className="mb-6">
                <span className="text-4xl font-bold text-[#F7F3ED] dark:text-[#0B0B0B]">$100</span>
              </div>
              <ul className="space-y-3 mb-6">
                {[
                  "Physical video card",
                  "1080p embedded screen",
                  "Includes Pro Edit",
                  "Beautiful linen finish",
                  "Ships to your door"
                ].map((item, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-[#F7F3ED]/80 dark:text-[#0B0B0B]/80">
                    <Check className="w-4 h-4 text-[#C9A36A] flex-shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <Link href="/create" className="block">
                <Button 
                  size="lg" 
                  variant="outline"
                  className="w-full h-12 font-semibold rounded-full border-[#F7F3ED] dark:border-[#0B0B0B] text-[#F7F3ED] dark:text-[#0B0B0B]"
                  data-testid="button-start-card"
                >
                  Start Free
                </Button>
              </Link>
            </motion.div>
          </div>

          <motion.p 
            className="text-center text-sm text-[#0B0B0B]/50 dark:text-[#F7F3ED]/50 mt-8"
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
          >
            Shipping included. Rush options available.
          </motion.p>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-20 bg-white dark:bg-[#111]">
        <div className="max-w-3xl mx-auto px-4 sm:px-6">
          <motion.div 
            className="text-center mb-12"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-3xl sm:text-4xl font-bold mb-4 text-[#0B0B0B] dark:text-[#F7F3ED]">
              Questions? We've got answers.
            </h2>
          </motion.div>

          <div className="space-y-3">
            {faqs.map((item, i) => (
              <motion.div
                key={i}
                className="bg-[#F7F3ED] dark:bg-[#1a1a1a] rounded-xl overflow-hidden"
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.05 }}
              >
                <button
                  onClick={() => setExpandedFaq(expandedFaq === i ? null : i)}
                  className="w-full flex items-center justify-between p-5 text-left"
                  data-testid={`faq-toggle-${i}`}
                >
                  <span className="font-semibold text-[#0B0B0B] dark:text-[#F7F3ED] pr-4">{item.q}</span>
                  {expandedFaq === i ? (
                    <ChevronUp className="w-5 h-5 text-[#C9A36A] flex-shrink-0" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-[#C9A36A] flex-shrink-0" />
                  )}
                </button>
                <AnimatePresence>
                  {expandedFaq === i && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                    >
                      <div className="px-5 pb-5">
                        <p className="text-sm text-[#0B0B0B]/70 dark:text-[#F7F3ED]/70 leading-relaxed">{item.a}</p>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-20 bg-gradient-to-br from-[#C9A36A] to-[#a88a54]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <Heart className="w-12 h-12 text-white/80 mx-auto mb-6" />
            <h2 className="text-3xl sm:text-4xl font-bold mb-4 text-white">
              Ready to create something unforgettable?
            </h2>
            <p className="text-white/80 mb-8 max-w-xl mx-auto text-lg">
              Imagine their face when they realize all those messages are for them.
            </p>
            <Link href="/create">
              <Button 
                size="lg" 
                className="bg-white text-[#C9A36A] hover:bg-white/90 h-14 px-10 text-base font-semibold rounded-full"
                data-testid="button-final-cta"
              >
                Create Your Gift — Free
                <ArrowRight className="ml-2 w-5 h-5" />
              </Button>
            </Link>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-10 bg-[#0B0B0B] dark:bg-[#F7F3ED]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row justify-between items-center gap-6">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-full bg-[#C9A36A] flex items-center justify-center">
                <Heart className="w-3 h-3 text-white fill-white" />
              </div>
              <span className="font-semibold text-[#F7F3ED] dark:text-[#0B0B0B]" data-testid="text-footer-logo">103Legacy</span>
            </div>
            <div className="flex items-center gap-6 text-sm text-[#F7F3ED]/60 dark:text-[#0B0B0B]/60">
              <a href="mailto:support@103legacy.com" className="hover:text-[#C9A36A] transition-colors" data-testid="link-email-support">
                support@103legacy.com
              </a>
              <span data-testid="text-footer-copyright">&copy; {new Date().getFullYear()} 103Legacy</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
