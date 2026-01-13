import { useState, useRef, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { 
  ArrowRight, Video, Gift, Users, Star, Play, 
  Heart, Check, Mail, Phone, ChevronDown, ChevronUp,
  Clock, Shield, Sparkles, MessageSquare, Share2,
  Smartphone, Package, Award, X
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/hooks/use-auth";

const pressLogos = [
  { name: "USA Today", text: "USA TODAY" },
  { name: "Forbes", text: "Forbes" },
  { name: "People", text: "People" },
  { name: "Good Morning America", text: "GMA" },
  { name: "Today Show", text: "TODAY" },
];

const testimonials = [
  {
    quote: "My mom literally couldn't stop crying. 24 of her closest friends and family all recorded messages, and seeing them all together was pure magic. Best birthday gift I've ever given.",
    author: "Sarah M.",
    occasion: "Mom's 60th Birthday",
    avatar: "S"
  },
  {
    quote: "I have zero editing skills and was dreading trying to compile videos from everyone. This made it SO easy. I just shared one link and everything was handled for me.",
    author: "Michael T.",
    occasion: "Dad's Retirement",
    avatar: "M"
  },
  {
    quote: "The linen card with the embedded screen is beautiful. It feels like a real keepsake, not just another digital file that gets lost. Grandma watches it every day.",
    author: "Jennifer K.",
    occasion: "Grandma's 80th",
    avatar: "J"
  },
  {
    quote: "Our whole family is spread across 4 countries. This was the only way we could all be 'together' for Dad's milestone birthday. He said it was the most thoughtful gift he's ever received.",
    author: "David R.",
    occasion: "Dad's 70th Birthday",
    avatar: "D"
  },
];

const features = [
  { 
    icon: Share2, 
    title: "One link for everyone", 
    desc: "Share a single link. Friends record from their phones — no app downloads, no accounts." 
  },
  { 
    icon: Smartphone, 
    title: "Phone-native format", 
    desc: "Vertical videos that look great on any screen. 15–60 seconds each, heartfelt and personal." 
  },
  { 
    icon: Video, 
    title: "Professional compilation", 
    desc: "We combine all videos into a beautiful montage. Add captions and music with Pro Edit." 
  },
  { 
    icon: Package, 
    title: "Premium keepsake card", 
    desc: "Beautiful linen card with embedded 1080p screen. Simple buttons to play and navigate." 
  },
  { 
    icon: Clock, 
    title: "Fast turnaround", 
    desc: "Ships approximately 2 days after your deadline. Rush options available." 
  },
  { 
    icon: MessageSquare, 
    title: "Real human support", 
    desc: "Text or email us anytime. We'll make sure this becomes the best gift you've ever given." 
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
    q: "What's included in the Pro Edit option?",
    a: "Pro Edit includes professional captions, background music, smooth transitions, and color correction. It transforms your compilation into a polished, TV-quality video."
  },
  {
    q: "Can I preview before it ships?",
    a: "Yes! You'll receive a digital preview to approve before we load it onto the card and ship."
  },
  {
    q: "What if someone's video doesn't work?",
    a: "We'll reach out and help troubleshoot. We've seen it all and can usually fix any format issues."
  },
];

const howItWorks = [
  {
    step: "1",
    title: "Create your project free",
    desc: "Tell us about the recipient and occasion. You'll get a shareable link to collect videos from friends and family."
  },
  {
    step: "2",
    title: "Receive your keepsake card",
    desc: "When you're ready, we compile everything into a beautiful montage and ship a premium video card to your door."
  },
];

export default function Home() {
  const [, setLocation] = useLocation();
  const { isAuthenticated, projects, isLoading: authLoading } = useAuth();
  const [expandedFaq, setExpandedFaq] = useState<number | null>(null);
  const [showPromoBar, setShowPromoBar] = useState(true);
  const pricingRef = useRef<HTMLDivElement>(null);

  // Redirect authenticated users to their projects
  useEffect(() => {
    if (!authLoading && isAuthenticated && projects.length > 0) {
      if (projects.length > 1) {
        setLocation("/my-projects");
      } else {
        setLocation(`/p/${projects[0].id}`);
      }
    }
  }, [authLoading, isAuthenticated, projects, setLocation]);

  const scrollToPricing = () => {
    pricingRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const fadeIn = {
    initial: { opacity: 0, y: 20 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.5 }
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#F7F3ED] dark:bg-[#0B0B0B]">
      <header className="fixed top-0 left-0 right-0 z-50 bg-[#F7F3ED]/90 dark:bg-[#0B0B0B]/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex items-center justify-between h-16">
          <span className="text-xl font-semibold tracking-tight text-[#0B0B0B] dark:text-[#F7F3ED]" data-testid="logo-header">
            103Legacy
          </span>
          <div className="flex items-center gap-2">
            {/* DEV ONLY - Remove before production */}
            <Link href="/projects">
              <Button 
                variant="outline" 
                size="sm"
                className="text-xs border-dashed border-orange-400 text-orange-600 dark:text-orange-400"
                data-testid="button-dev-projects"
              >
                [DEV] Projects
              </Button>
            </Link>
            <Link href="/login">
              <Button 
                variant="ghost" 
                className="text-[#0B0B0B] dark:text-[#F7F3ED] hover:bg-[#0B0B0B]/10 dark:hover:bg-[#F7F3ED]/10"
                data-testid="button-login-header"
              >
                Log In
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <section className="relative pt-24 pb-16 lg:pt-32 lg:pb-24 overflow-hidden">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              <div className="flex items-center gap-2 mb-6">
                <div className="flex">
                  {[1,2,3,4,5].map(i => (
                    <Star key={i} className="w-5 h-5 text-[#C9A36A] fill-[#C9A36A]" />
                  ))}
                </div>
                <span className="text-sm text-[#0B0B0B]/70 dark:text-[#F7F3ED]/70">
                  Rated <strong>5/5</strong> by <strong>500+</strong> customers
                </span>
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-[3.5rem] font-bold tracking-tight mb-6 leading-[1.1] text-[#0B0B0B] dark:text-[#F7F3ED]">
                Show someone they are loved with a video gift they'll treasure forever
              </h1>
              
              <p className="text-lg text-[#0B0B0B]/70 dark:text-[#F7F3ED]/70 mb-8 leading-relaxed">
                Collect heartfelt video messages from friends and family with one simple link. We compile them into a beautiful montage and deliver a premium keepsake video card.
              </p>
              
              <Link href="/create">
                <Button 
                  size="lg" 
                  className="bg-[#0B0B0B] dark:bg-[#F7F3ED] text-[#F7F3ED] dark:text-[#0B0B0B] hover:bg-[#0B0B0B]/90 dark:hover:bg-[#F7F3ED]/90 h-14 px-10 text-base font-semibold rounded-full"
                  data-testid="button-get-started-hero"
                >
                  START YOUR VIDEO GIFT FREE
                  <ArrowRight className="ml-2 w-4 h-4" />
                </Button>
              </Link>
            </motion.div>

            <motion.div 
              className="relative"
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
            >
              <div className="relative">
                <div className="grid grid-cols-2 gap-3">
                  {[
                    "https://images.unsplash.com/photo-1531983412531-1f49a365ffed?w=300&h=400&fit=crop",
                    "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=300&h=400&fit=crop",
                    "https://images.unsplash.com/photo-1511895426328-dc8714191300?w=300&h=400&fit=crop",
                    "https://images.unsplash.com/photo-1516575334481-f85287c2c82d?w=300&h=400&fit=crop",
                  ].map((src, i) => (
                    <div 
                      key={i} 
                      className="aspect-[3/4] rounded-2xl overflow-hidden bg-[#0B0B0B]/10 dark:bg-[#F7F3ED]/10"
                    >
                      <img 
                        src={src} 
                        alt={`Happy moment ${i + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ))}
                </div>
                <div className="absolute -bottom-4 -left-4 bg-white dark:bg-[#1a1a1a] rounded-xl px-4 py-3 shadow-lg border border-[#0B0B0B]/10 dark:border-[#F7F3ED]/10">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-[#C9A36A] flex items-center justify-center">
                      <Play className="w-4 h-4 text-white fill-white" />
                    </div>
                    <div>
                      <p className="font-semibold text-sm text-[#0B0B0B] dark:text-[#F7F3ED]">24 videos collected</p>
                      <p className="text-xs text-[#0B0B0B]/60 dark:text-[#F7F3ED]/60">Ready to compile</p>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      <section className="py-6 bg-[#0B0B0B] dark:bg-[#F7F3ED]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex flex-wrap justify-center items-center gap-8 md:gap-16">
            {pressLogos.map((logo, i) => (
              <span 
                key={i} 
                className="text-[#F7F3ED]/60 dark:text-[#0B0B0B]/60 font-serif text-lg md:text-xl font-medium"
              >
                {logo.text}
              </span>
            ))}
          </div>
        </div>
      </section>

      <section className="py-20 bg-[#F7F3ED] dark:bg-[#0B0B0B]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <motion.div 
            className="text-center mb-16"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-3xl sm:text-4xl font-bold mb-4 text-[#0B0B0B] dark:text-[#F7F3ED]">
              Real reviews from real customers
            </h2>
          </motion.div>

          <div className="grid md:grid-cols-2 gap-6">
            {testimonials.map((item, i) => (
              <motion.div
                key={i}
                className="bg-white dark:bg-[#1a1a1a] rounded-2xl p-6 md:p-8 border border-[#0B0B0B]/5 dark:border-[#F7F3ED]/10"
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
                <p className="text-[#0B0B0B] dark:text-[#F7F3ED] mb-6 leading-relaxed italic">
                  "{item.quote}"
                </p>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[#C9A36A]/20 flex items-center justify-center">
                    <span className="text-sm font-semibold text-[#C9A36A]">{item.avatar}</span>
                  </div>
                  <div>
                    <p className="font-semibold text-sm text-[#0B0B0B] dark:text-[#F7F3ED]">{item.author}</p>
                    <p className="text-xs text-[#0B0B0B]/60 dark:text-[#F7F3ED]/60">{item.occasion}</p>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-20 bg-white dark:bg-[#111]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <motion.div 
            className="text-center mb-16"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-3xl sm:text-4xl font-bold mb-4 text-[#0B0B0B] dark:text-[#F7F3ED]">
              How it works
            </h2>
            <p className="text-[#0B0B0B]/70 dark:text-[#F7F3ED]/70 max-w-xl mx-auto">
              Creating a heartfelt video gift takes minutes, not hours. No editing skills required.
            </p>
          </motion.div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
            {howItWorks.map((item, i) => (
              <motion.div
                key={i}
                className="text-center"
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
              >
                <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-[#C9A36A] flex items-center justify-center">
                  <span className="text-2xl font-bold text-white">{item.step}</span>
                </div>
                <h3 className="text-lg font-semibold mb-3 text-[#0B0B0B] dark:text-[#F7F3ED]">{item.title}</h3>
                <p className="text-sm text-[#0B0B0B]/70 dark:text-[#F7F3ED]/70 leading-relaxed">{item.desc}</p>
              </motion.div>
            ))}
          </div>

          <motion.div 
            className="text-center mt-12"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <Link href="/create">
              <Button 
                size="lg" 
                className="bg-[#0B0B0B] dark:bg-[#F7F3ED] text-[#F7F3ED] dark:text-[#0B0B0B] hover:bg-[#0B0B0B]/90 dark:hover:bg-[#F7F3ED]/90 h-14 px-10 text-base font-semibold rounded-full"
                data-testid="button-start-creating"
              >
                START CREATING — IT'S FREE
                <ArrowRight className="ml-2 w-4 h-4" />
              </Button>
            </Link>
          </motion.div>
        </div>
      </section>

      <section className="py-20 bg-[#F7F3ED] dark:bg-[#0B0B0B]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <motion.div 
            className="text-center mb-16"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-3xl sm:text-4xl font-bold mb-4 text-[#0B0B0B] dark:text-[#F7F3ED]">
              It's more than just a video
            </h2>
            <p className="text-[#0B0B0B]/70 dark:text-[#F7F3ED]/70 max-w-xl mx-auto">
              Everything you need to create the most meaningful gift they've ever received.
            </p>
          </motion.div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((item, i) => (
              <motion.div
                key={i}
                className="bg-white dark:bg-[#1a1a1a] rounded-2xl p-6 border border-[#0B0B0B]/5 dark:border-[#F7F3ED]/10"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.08 }}
              >
                <div className="w-12 h-12 rounded-xl bg-[#C9A36A]/10 flex items-center justify-center mb-4">
                  <item.icon className="w-6 h-6 text-[#C9A36A]" />
                </div>
                <h3 className="font-semibold mb-2 text-[#0B0B0B] dark:text-[#F7F3ED]">{item.title}</h3>
                <p className="text-sm text-[#0B0B0B]/70 dark:text-[#F7F3ED]/70 leading-relaxed">{item.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-12 bg-[#0B0B0B] dark:bg-[#F7F3ED]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-center">
            <p className="text-lg text-[#F7F3ED]/80 dark:text-[#0B0B0B]/80 mb-2">Perfect for</p>
            <div className="flex flex-wrap justify-center gap-3">
              {[
                "Moms & Dads",
                "Grandparents",
                "Milestone Birthdays",
                "Retirements",
                "Anniversaries",
                "Weddings",
                "Graduations"
              ].map((item, i) => (
                <span
                  key={i}
                  className="px-4 py-2 bg-[#F7F3ED]/10 dark:bg-[#0B0B0B]/10 text-[#F7F3ED] dark:text-[#0B0B0B] rounded-full text-sm font-medium"
                >
                  {item}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section ref={pricingRef} className="py-20 bg-white dark:bg-[#111]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <motion.div 
            className="text-center mb-16"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-3xl sm:text-4xl font-bold mb-4 text-[#0B0B0B] dark:text-[#F7F3ED]">
              Simple, transparent pricing
            </h2>
            <p className="text-[#0B0B0B]/70 dark:text-[#F7F3ED]/70 max-w-xl mx-auto">
              Start free — you only pay when you're ready to finalize and ship your keepsake card.
            </p>
          </motion.div>

          <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto">
            <motion.div
              className="bg-[#F7F3ED] dark:bg-[#1a1a1a] rounded-2xl p-8 border border-[#0B0B0B]/10 dark:border-[#F7F3ED]/10"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
            >
              <h3 className="text-xl font-bold mb-2 text-[#0B0B0B] dark:text-[#F7F3ED]">Standard</h3>
              <p className="text-[#0B0B0B]/60 dark:text-[#F7F3ED]/60 text-sm mb-4">Perfect for most occasions</p>
              <div className="mb-6">
                <span className="text-4xl font-bold text-[#0B0B0B] dark:text-[#F7F3ED]">$95</span>
                <span className="text-[#0B0B0B]/60 dark:text-[#F7F3ED]/60"> – $145</span>
              </div>
              <ul className="space-y-3 mb-8">
                {[
                  "Premium linen video card",
                  "1080p embedded screen",
                  "Unlimited video contributors",
                  "Vertical montage compilation",
                  "Digital preview before shipping",
                  "~2 day turnaround"
                ].map((item, i) => (
                  <li key={i} className="flex items-start gap-3 text-sm text-[#0B0B0B]/80 dark:text-[#F7F3ED]/80">
                    <Check className="w-5 h-5 text-[#C9A36A] flex-shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <Link href="/create" className="w-full block">
                <Button 
                  size="lg" 
                  className="w-full bg-[#0B0B0B] dark:bg-[#F7F3ED] text-[#F7F3ED] dark:text-[#0B0B0B] hover:bg-[#0B0B0B]/90 dark:hover:bg-[#F7F3ED]/90 h-14 font-semibold rounded-full"
                  data-testid="button-start-standard"
                >
                  START FREE
                </Button>
              </Link>
            </motion.div>

            <motion.div
              className="bg-[#0B0B0B] dark:bg-[#F7F3ED] rounded-2xl p-8 border-2 border-[#C9A36A] relative"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
            >
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-[#C9A36A] text-white text-xs font-semibold px-4 py-1 rounded-full">
                MOST POPULAR
              </div>
              <h3 className="text-xl font-bold mb-2 text-[#F7F3ED] dark:text-[#0B0B0B]">Pro Edit</h3>
              <p className="text-[#F7F3ED]/60 dark:text-[#0B0B0B]/60 text-sm mb-4">TV-quality polish</p>
              <div className="mb-6">
                <span className="text-4xl font-bold text-[#F7F3ED] dark:text-[#0B0B0B]">$145</span>
                <span className="text-[#F7F3ED]/60 dark:text-[#0B0B0B]/60"> – $245</span>
              </div>
              <ul className="space-y-3 mb-8">
                {[
                  "Everything in Standard",
                  "Professional captions",
                  "Background music",
                  "Smooth transitions",
                  "Color correction",
                  "Priority support"
                ].map((item, i) => (
                  <li key={i} className="flex items-start gap-3 text-sm text-[#F7F3ED]/80 dark:text-[#0B0B0B]/80">
                    <Check className="w-5 h-5 text-[#C9A36A] flex-shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <Link href="/create" className="w-full block">
                <Button 
                  size="lg" 
                  className="w-full bg-[#C9A36A] text-white hover:bg-[#C9A36A]/90 h-14 font-semibold rounded-full"
                  data-testid="button-start-pro"
                >
                  START FREE
                </Button>
              </Link>
            </motion.div>
          </div>

          <motion.p 
            className="text-center text-sm text-[#0B0B0B]/60 dark:text-[#F7F3ED]/60 mt-8"
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
          >
            Questions? Text us anytime — we're here to help.
          </motion.p>
        </div>
      </section>

      <section className="py-20 bg-[#F7F3ED] dark:bg-[#0B0B0B]">
        <div className="max-w-3xl mx-auto px-4 sm:px-6">
          <motion.div 
            className="text-center mb-12"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-3xl sm:text-4xl font-bold mb-4 text-[#0B0B0B] dark:text-[#F7F3ED]">
              Frequently asked questions
            </h2>
            <p className="text-[#0B0B0B]/70 dark:text-[#F7F3ED]/70">
              Everything you need to know before creating your gift.
            </p>
          </motion.div>

          <div className="space-y-3">
            {faqs.map((item, i) => (
              <motion.div
                key={i}
                className="bg-white dark:bg-[#1a1a1a] rounded-xl border border-[#0B0B0B]/5 dark:border-[#F7F3ED]/10 overflow-hidden"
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

      <section className="py-20 bg-[#0B0B0B] dark:bg-[#F7F3ED]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-3xl sm:text-4xl font-bold mb-4 text-[#F7F3ED] dark:text-[#0B0B0B]">
              Ready to create something unforgettable?
            </h2>
            <p className="text-[#F7F3ED]/70 dark:text-[#0B0B0B]/70 mb-8 max-w-xl mx-auto">
              Imagine their face when they realize all those messages are for them.
            </p>
            <Link href="/create">
              <Button 
                size="lg" 
                className="bg-[#C9A36A] text-white hover:bg-[#C9A36A]/90 h-14 px-10 text-base font-semibold rounded-full"
                data-testid="button-final-cta"
              >
                START YOUR VIDEO GIFT FREE
                <ArrowRight className="ml-2 w-4 h-4" />
              </Button>
            </Link>
          </motion.div>
        </div>
      </section>

      <footer className="py-8 bg-[#F7F3ED] dark:bg-[#0B0B0B] border-t border-[#0B0B0B]/10 dark:border-[#F7F3ED]/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row justify-between items-center gap-4 text-sm text-[#0B0B0B]/60 dark:text-[#F7F3ED]/60">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-[#0B0B0B] dark:text-[#F7F3ED]" data-testid="text-footer-logo">103Legacy</span>
              <span data-testid="text-footer-copyright">&copy; {new Date().getFullYear()}</span>
            </div>
            <div className="flex items-center gap-4">
              <a href="mailto:support@103legacy.com" className="hover:text-[#0B0B0B] dark:hover:text-[#F7F3ED] transition-colors flex items-center gap-1" data-testid="link-email-support">
                <Mail className="w-4 h-4" />
                <span data-testid="text-support-email">support@103legacy.com</span>
              </a>
            </div>
          </div>
        </div>
      </footer>

      <AnimatePresence>
        {showPromoBar && (
          <motion.div
            initial={{ y: 100 }}
            animate={{ y: 0 }}
            exit={{ y: 100 }}
            className="fixed bottom-0 left-0 right-0 z-50 bg-[#0B0B0B] dark:bg-[#F7F3ED] border-t border-[#C9A36A]/30"
          >
            <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="text-center sm:text-left">
                <p className="text-sm text-[#F7F3ED] dark:text-[#0B0B0B]">
                  <span className="font-semibold">Free shipping</span>
                  <span className="text-[#F7F3ED]/70 dark:text-[#0B0B0B]/70"> on all orders</span>
                </p>
              </div>
              <div className="flex items-center gap-3">
                <Link href="/create">
                  <Button 
                    size="sm"
                    className="bg-[#C9A36A] text-white hover:bg-[#C9A36A]/90 font-semibold rounded-full"
                    data-testid="button-promo-bar-cta"
                  >
                    START FREE
                  </Button>
                </Link>
                <button 
                  onClick={() => setShowPromoBar(false)}
                  className="text-[#F7F3ED]/60 dark:text-[#0B0B0B]/60 hover:text-[#F7F3ED] dark:hover:text-[#0B0B0B] transition-colors"
                  data-testid="button-close-promo"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
