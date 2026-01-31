import { useState, useRef, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { 
  ArrowRight, Video, Gift, Users, Star, Play, 
  Heart, Check, ChevronDown, ChevronUp,
  Smartphone, Package, Pause
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/hooks/use-auth";
import { useQuery } from "@tanstack/react-query";
import type { ReactionVideo } from "@shared/schema";

const milestones = [
  { age: "60th", label: "Birthday", desc: "Celebrate six decades of love, wisdom, and cherished memories" },
  { age: "50th", label: "Birthday", desc: "Half a century of making everyone's life brighter" },
  { age: "Retirement", label: "", desc: "Honor years of dedication with messages from everyone who benefited" },
  { age: "80th", label: "Birthday", desc: "Eight decades of a life well-lived, celebrated by those who love them" },
];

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
    a: "As many as you want! Most projects average 28 contributors, but we've had compilations with 50+ videos."
  },
  {
    q: "How fast will I receive the card?",
    a: "Once all videos are in and your deadline passes, we compile within 24–48 hours and ship immediately. Most customers receive their card within 5–7 days total."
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
    title: "Tell us who you're celebrating",
    desc: "Takes 2 minutes. Choose the occasion, add their name, set a deadline."
  },
  {
    step: "2",
    icon: Users,
    title: "Share one link with everyone",
    desc: "Friends & family record from their phones. No app needed, no accounts."
  },
  {
    step: "3",
    icon: Heart,
    title: "Watch them feel unforgettable",
    desc: "We compile it all. They unwrap a gift that shows exactly how loved they are."
  },
];

export default function Home() {
  const [, setLocation] = useLocation();
  const { isAuthenticated, projects, isLoading: authLoading } = useAuth();
  const [expandedFaq, setExpandedFaq] = useState<number | null>(null);
  const [heroVideoPlaying, setHeroVideoPlaying] = useState(false);
  const heroVideoRef = useRef<HTMLVideoElement>(null);

  const { data: reactionVideos = [] } = useQuery<ReactionVideo[]>({
    queryKey: ["/api/reaction-videos"],
  });

  // Get the first reaction video with a video URL for the hero
  const heroReactionVideo = reactionVideos.find(v => v.videoUrl && v.videoUrl.length > 0);

  useEffect(() => {
    if (!authLoading && isAuthenticated && projects.length > 0) {
      if (projects.length > 1) {
        setLocation("/my-projects");
      } else {
        setLocation(`/p/${projects[0].id}`);
      }
    }
  }, [authLoading, isAuthenticated, projects, setLocation]);

  const handleHeroVideoClick = () => {
    if (heroVideoRef.current) {
      if (heroVideoPlaying) {
        heroVideoRef.current.pause();
      } else {
        heroVideoRef.current.play();
      }
      setHeroVideoPlaying(!heroVideoPlaying);
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#F7F3ED] dark:bg-[#0B0B0B]">
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-[#F7F3ED]/95 dark:bg-[#0B0B0B]/95 backdrop-blur-md border-b border-[#0B0B0B]/5 dark:border-[#F7F3ED]/5">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex items-center justify-between h-16">
          <Link href="/" data-testid="link-logo-header">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-[#C9A36A] flex items-center justify-center">
                <Heart className="w-4 h-4 text-white fill-white" />
              </div>
              <span className="text-xl font-semibold tracking-tight text-[#0B0B0B] dark:text-[#F7F3ED]">
                103Legacy
              </span>
            </div>
          </Link>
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
                className="gold-bg text-white rounded-full px-5"
                data-testid="button-start-header"
              >
                Start Free
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section - Emotion First */}
      <section className="relative pt-20 pb-6 sm:pt-24 sm:pb-8 lg:pt-32 lg:pb-12 overflow-hidden">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          {/* Mobile: Centered layout */}
          <div className="lg:hidden text-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
            >
              <p className="text-[#C9A36A] font-medium mb-2 text-xs uppercase tracking-wide">
                The best way to show someone you love them
              </p>
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight mb-4 text-[#0B0B0B] dark:text-[#F7F3ED] leading-[1.15]">
                Make them feel <span className="text-[#C9A36A]">unforgettable</span>
              </h1>
              
              <p className="text-base text-[#0B0B0B]/70 dark:text-[#F7F3ED]/70 mb-4 leading-relaxed max-w-md mx-auto">
                Imagine their face when they realize all those video messages are for <em>them</em>.
              </p>

              {/* Smaller video for mobile */}
              <div className="relative aspect-[9/16] max-w-[200px] sm:max-w-[240px] mx-auto rounded-2xl overflow-hidden shadow-xl bg-black mb-5">
                {heroReactionVideo?.videoUrl ? (
                  <>
                    <video
                      ref={heroVideoRef}
                      src={heroReactionVideo.videoUrl}
                      poster={heroReactionVideo.thumbnailUrl}
                      className="w-full h-full object-cover"
                      playsInline
                      loop
                      muted
                      onPlay={() => setHeroVideoPlaying(true)}
                      onPause={() => setHeroVideoPlaying(false)}
                      data-testid="hero-reaction-video-mobile"
                    />
                    <button
                      onClick={handleHeroVideoClick}
                      className="absolute inset-0 flex items-center justify-center bg-black/20"
                      data-testid="button-play-hero-video-mobile"
                    >
                      <div className={`w-12 h-12 rounded-full bg-white/90 flex items-center justify-center ${heroVideoPlaying ? 'opacity-0' : 'opacity-100'}`}>
                        {heroVideoPlaying ? (
                          <Pause className="w-5 h-5 text-[#0B0B0B]" />
                        ) : (
                          <Play className="w-5 h-5 text-[#0B0B0B] ml-0.5" />
                        )}
                      </div>
                    </button>
                  </>
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#C9A36A]/20 to-[#C9A36A]/40 flex items-center justify-center">
                    <Heart className="w-8 h-8 text-[#C9A36A]" />
                  </div>
                )}
              </div>

              <p className="text-[#0B0B0B]/60 dark:text-[#F7F3ED]/60 mb-5 text-xs">
                <strong className="text-[#0B0B0B] dark:text-[#F7F3ED]">237 moments of joy</strong> created with <strong className="text-[#0B0B0B] dark:text-[#F7F3ED]">28 contributors</strong> on average
              </p>
              
              <Link href="/create">
                <Button 
                  size="lg" 
                  className="bg-[#0B0B0B] dark:bg-[#F7F3ED] text-[#F7F3ED] dark:text-[#0B0B0B] px-8 font-semibold rounded-full w-full max-w-xs"
                  data-testid="button-get-started-hero-mobile"
                >
                  Create Their Moment
                  <ArrowRight className="ml-2 w-5 h-5" />
                </Button>
              </Link>
              <p className="text-xs text-[#0B0B0B]/50 dark:text-[#F7F3ED]/50 mt-3">Free to start. Only pay when ready.</p>
            </motion.div>
          </div>

          {/* Desktop: Side-by-side layout */}
          <div className="hidden lg:grid lg:grid-cols-2 gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              <p className="text-[#C9A36A] font-medium mb-3 text-sm uppercase tracking-wide">
                The best way to show someone you love them
              </p>
              <h1 className="text-[3.5rem] font-bold tracking-tight mb-6 text-[#0B0B0B] dark:text-[#F7F3ED] leading-[1.1]">
                Make them feel <span className="text-[#C9A36A]">unforgettable</span>
              </h1>
              
              <p className="text-lg text-[#0B0B0B]/70 dark:text-[#F7F3ED]/70 mb-6 leading-relaxed">
                Imagine their face when they realize all those video messages are for <em>them</em>. 
                The tears. The laughter. The moment they finally see how loved they truly are.
              </p>

              <p className="text-[#0B0B0B]/60 dark:text-[#F7F3ED]/60 mb-8 text-sm">
                We've helped create <strong className="text-[#0B0B0B] dark:text-[#F7F3ED]">237 moments of pure joy</strong> with an average of <strong className="text-[#0B0B0B] dark:text-[#F7F3ED]">28 people</strong> contributing messages per gift.
              </p>
              
              <Link href="/create">
                <Button 
                  size="lg" 
                  className="bg-[#0B0B0B] dark:bg-[#F7F3ED] text-[#F7F3ED] dark:text-[#0B0B0B] px-8 font-semibold rounded-full"
                  data-testid="button-get-started-hero"
                >
                  Create Their Moment
                  <ArrowRight className="ml-2 w-5 h-5" />
                </Button>
              </Link>
              <p className="text-sm text-[#0B0B0B]/50 dark:text-[#F7F3ED]/50 mt-4">Free to start. Only pay when you're ready.</p>
            </motion.div>

            <motion.div
              className="relative"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6, delay: 0.2 }}
            >
              <div className="relative aspect-[9/16] max-w-[320px] mx-auto rounded-3xl overflow-hidden shadow-2xl bg-black">
                {heroReactionVideo?.videoUrl ? (
                  <>
                    <video
                      ref={heroVideoRef}
                      src={heroReactionVideo.videoUrl}
                      poster={heroReactionVideo.thumbnailUrl}
                      className="w-full h-full object-cover"
                      playsInline
                      loop
                      onPlay={() => setHeroVideoPlaying(true)}
                      onPause={() => setHeroVideoPlaying(false)}
                      data-testid="hero-reaction-video"
                    />
                    <button
                      onClick={handleHeroVideoClick}
                      className="absolute inset-0 flex items-center justify-center bg-black/20"
                      data-testid="button-play-hero-video"
                    >
                      <div className={`w-16 h-16 rounded-full bg-white/90 flex items-center justify-center ${heroVideoPlaying ? 'opacity-0' : 'opacity-100'}`}>
                        {heroVideoPlaying ? (
                          <Pause className="w-6 h-6 text-[#0B0B0B] ml-0" />
                        ) : (
                          <Play className="w-6 h-6 text-[#0B0B0B] ml-1" />
                        )}
                      </div>
                    </button>
                  </>
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#C9A36A]/20 to-[#C9A36A]/40 flex items-center justify-center">
                    <div className="text-center p-6">
                      <Heart className="w-12 h-12 text-[#C9A36A] mx-auto mb-4" />
                      <p className="text-[#0B0B0B]/60 dark:text-[#F7F3ED]/60 text-sm">
                        Watch real reactions
                      </p>
                    </div>
                  </div>
                )}
                
                {/* Floating quote */}
                <div className="absolute bottom-4 left-4 right-4 bg-white/95 dark:bg-[#1a1a1a]/95 backdrop-blur rounded-xl p-3 shadow-lg">
                  <p className="text-xs text-[#0B0B0B] dark:text-[#F7F3ED] italic">
                    "I had no idea how loved I was until I watched this"
                  </p>
                </div>
              </div>

              {/* Decorative elements */}
              <div className="absolute -top-4 -right-4 w-20 h-20 bg-[#C9A36A]/10 rounded-full blur-2xl" />
              <div className="absolute -bottom-8 -left-8 w-32 h-32 bg-[#C9A36A]/10 rounded-full blur-3xl" />
            </motion.div>
          </div>
        </div>
      </section>

      {/* They Deserve This - Milestone Birthdays */}
      <section className="py-10 sm:py-16 bg-white dark:bg-[#111]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <motion.div 
            className="text-center mb-8 sm:mb-12"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold mb-3 sm:mb-4 text-[#0B0B0B] dark:text-[#F7F3ED]">
              They deserve to feel celebrated
            </h2>
            <p className="text-[#0B0B0B]/70 dark:text-[#F7F3ED]/70 max-w-2xl mx-auto text-sm sm:text-lg">
              A card gets thrown away. A video gift? They'll watch it a hundred times.
            </p>
          </motion.div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {milestones.map((item, i) => (
              <Link key={i} href="/create">
                <motion.div
                  className="bg-[#F7F3ED] dark:bg-[#1a1a1a] rounded-xl sm:rounded-2xl p-4 sm:p-6 text-center hover-elevate cursor-pointer h-full"
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.1 }}
                  data-testid={`link-milestone-${item.age.toLowerCase().replace(/\s/g, '-')}`}
                >
                  <div className="text-2xl sm:text-4xl font-bold text-[#C9A36A] mb-1 sm:mb-2">{item.age}</div>
                  {item.label && <div className="text-sm sm:text-lg font-semibold text-[#0B0B0B] dark:text-[#F7F3ED] mb-1 sm:mb-2">{item.label}</div>}
                  <p className="text-xs sm:text-sm text-[#0B0B0B]/60 dark:text-[#F7F3ED]/60 hidden sm:block">{item.desc}</p>
                </motion.div>
              </Link>
            ))}
          </div>

          <motion.div 
            className="text-center mt-10"
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
          >
            <Link href="/create">
              <Button 
                variant="outline" 
                size="lg"
                className="rounded-full px-8"
                data-testid="button-other-occasions"
              >
                Or choose another occasion
                <ArrowRight className="ml-2 w-4 h-4" />
              </Button>
            </Link>
          </motion.div>
        </div>
      </section>

      {/* Emotional Testimonials */}
      <section className="py-10 sm:py-16 bg-[#F7F3ED] dark:bg-[#0B0B0B]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <motion.div 
            className="text-center mb-6 sm:mb-12"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold mb-2 sm:mb-4 text-[#0B0B0B] dark:text-[#F7F3ED]">
              These reactions say it all
            </h2>
            <p className="text-sm sm:text-base text-[#0B0B0B]/70 dark:text-[#F7F3ED]/70">
              Real stories from real families
            </p>
          </motion.div>

          <div className="grid md:grid-cols-2 gap-4 sm:gap-6">
            {testimonials.map((item, i) => (
              <motion.div
                key={i}
                className="bg-white dark:bg-[#1a1a1a] rounded-xl sm:rounded-2xl p-4 sm:p-6 md:p-8 border border-[#C9A36A]/10"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                data-testid={`testimonial-${i}`}
              >
                <div className="flex gap-1 mb-3 sm:mb-4">
                  {[1,2,3,4,5].map(j => (
                    <Star key={j} className="w-3 h-3 sm:w-4 sm:h-4 text-[#C9A36A] fill-[#C9A36A]" />
                  ))}
                </div>
                <p className="text-[#0B0B0B] dark:text-[#F7F3ED] mb-4 sm:mb-6 leading-relaxed text-sm sm:text-lg">
                  "{item.quote}"
                </p>
                <div className="flex items-center gap-2 sm:gap-3">
                  <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-[#C9A36A] flex items-center justify-center">
                    <span className="text-xs sm:text-sm font-semibold text-white">{item.avatar}</span>
                  </div>
                  <div>
                    <p className="font-semibold text-xs sm:text-sm text-[#0B0B0B] dark:text-[#F7F3ED]">{item.author}</p>
                    <p className="text-[10px] sm:text-xs text-[#C9A36A]">{item.occasion}</p>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works - Keep It Simple */}
      <section className="py-10 sm:py-16 bg-white dark:bg-[#111]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <motion.div 
            className="text-center mb-8 sm:mb-12"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-xl sm:text-3xl lg:text-4xl font-bold mb-3 sm:mb-4 text-[#0B0B0B] dark:text-[#F7F3ED]">
              So easy you'll wonder why you didn't do this sooner
            </h2>
            <p className="text-sm sm:text-base text-[#0B0B0B]/70 dark:text-[#F7F3ED]/70 max-w-xl mx-auto">
              No editing skills. No chasing people. We handle everything.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 sm:gap-8 lg:gap-12">
            {howItWorks.map((item, i) => (
              <motion.div
                key={i}
                className="text-center relative"
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.15 }}
              >
                {i < 2 && (
                  <div className="hidden sm:block absolute top-10 left-[60%] w-[80%] h-[2px] bg-gradient-to-r from-[#C9A36A]/40 to-[#C9A36A]/10" />
                )}
                
                <div className="w-14 h-14 sm:w-20 sm:h-20 mx-auto mb-4 sm:mb-6 rounded-xl sm:rounded-2xl bg-[#C9A36A]/10 flex items-center justify-center relative">
                  <item.icon className="w-6 h-6 sm:w-8 sm:h-8 text-[#C9A36A]" />
                  <div className="absolute -top-1 -right-1 sm:-top-2 sm:-right-2 w-5 h-5 sm:w-7 sm:h-7 rounded-full bg-[#C9A36A] flex items-center justify-center">
                    <span className="text-xs sm:text-sm font-bold text-white">{item.step}</span>
                  </div>
                </div>
                <h3 className="text-base sm:text-lg font-semibold mb-2 sm:mb-3 text-[#0B0B0B] dark:text-[#F7F3ED]">{item.title}</h3>
                <p className="text-xs sm:text-sm text-[#0B0B0B]/70 dark:text-[#F7F3ED]/70 leading-relaxed max-w-xs mx-auto">{item.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section className="py-10 sm:py-16 bg-[#F7F3ED] dark:bg-[#0B0B0B]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <motion.div 
            className="text-center mb-8 sm:mb-12"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold mb-3 sm:mb-4 text-[#0B0B0B] dark:text-[#F7F3ED]">
              Simple, honest pricing
            </h2>
            <p className="text-sm sm:text-base text-[#0B0B0B]/70 dark:text-[#F7F3ED]/70 max-w-xl mx-auto">
              Start free. Collect all the videos. Only pay when you're ready.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6 max-w-5xl mx-auto">
            {/* Standard */}
            <motion.div
              className="bg-white dark:bg-[#1a1a1a] rounded-2xl sm:rounded-3xl p-5 sm:p-6 border border-[#0B0B0B]/5 dark:border-[#F7F3ED]/10"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
            >
              <div className="mb-3 sm:mb-4">
                <h3 className="text-base sm:text-lg font-bold mb-1 text-[#0B0B0B] dark:text-[#F7F3ED]">Standard</h3>
                <p className="text-[#0B0B0B]/60 dark:text-[#F7F3ED]/60 text-xs">Digital montage</p>
              </div>
              <div className="mb-4 sm:mb-6">
                <span className="text-3xl sm:text-4xl font-bold text-[#0B0B0B] dark:text-[#F7F3ED]">$20</span>
              </div>
              <ul className="space-y-2 sm:space-y-3 mb-4 sm:mb-6">
                {[
                  "Vertical video montage",
                  "Unlimited contributors",
                  "Digital download",
                  "Basic transitions"
                ].map((item, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs sm:text-sm text-[#0B0B0B]/80 dark:text-[#F7F3ED]/80">
                    <Check className="w-3 h-3 sm:w-4 sm:h-4 text-[#C9A36A] flex-shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <Link href="/create" className="block">
                <Button 
                  variant="outline"
                  className="w-full font-semibold rounded-full border-[#0B0B0B] dark:border-[#F7F3ED] text-[#0B0B0B] dark:text-[#F7F3ED]"
                  data-testid="button-start-standard"
                >
                  Start Free
                </Button>
              </Link>
            </motion.div>

            {/* Pro Edit */}
            <motion.div
              className="bg-white dark:bg-[#1a1a1a] rounded-2xl sm:rounded-3xl p-5 sm:p-6 border-2 border-[#C9A36A] relative order-first sm:order-none"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
            >
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-[#C9A36A] text-white text-[10px] sm:text-xs font-bold px-3 py-1 rounded-full">
                POPULAR
              </div>
              <div className="mb-3 sm:mb-4">
                <h3 className="text-base sm:text-lg font-bold mb-1 text-[#0B0B0B] dark:text-[#F7F3ED]">Pro Edit</h3>
                <p className="text-[#0B0B0B]/60 dark:text-[#F7F3ED]/60 text-xs">Professional polish</p>
              </div>
              <div className="mb-4 sm:mb-6">
                <span className="text-3xl sm:text-4xl font-bold text-[#0B0B0B] dark:text-[#F7F3ED]">$35</span>
              </div>
              <ul className="space-y-2 sm:space-y-3 mb-4 sm:mb-6">
                {[
                  "Everything in Standard",
                  "Professional captions",
                  "Background music",
                  "Smooth transitions",
                  "Color correction"
                ].map((item, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs sm:text-sm text-[#0B0B0B]/80 dark:text-[#F7F3ED]/80">
                    <Check className="w-3 h-3 sm:w-4 sm:h-4 text-[#C9A36A] flex-shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <Link href="/create" className="block">
                <Button 
                  className="w-full gold-bg text-white font-semibold rounded-full"
                  data-testid="button-start-pro"
                >
                  Start Free
                </Button>
              </Link>
            </motion.div>

            {/* Video Card */}
            <motion.div
              className="bg-[#0B0B0B] dark:bg-[#F7F3ED] rounded-2xl sm:rounded-3xl p-5 sm:p-6 relative overflow-hidden"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.2 }}
            >
              <div className="mb-3 sm:mb-4">
                <h3 className="text-base sm:text-lg font-bold mb-1 text-[#F7F3ED] dark:text-[#0B0B0B]">Video Card</h3>
                <p className="text-[#F7F3ED]/60 dark:text-[#0B0B0B]/60 text-xs">Premium keepsake</p>
              </div>
              <div className="mb-4 sm:mb-6">
                <span className="text-3xl sm:text-4xl font-bold text-[#F7F3ED] dark:text-[#0B0B0B]">$100</span>
              </div>
              <ul className="space-y-2 sm:space-y-3 mb-4 sm:mb-6">
                {[
                  "Physical video card",
                  "1080p embedded screen",
                  "Includes Pro Edit",
                  "Beautiful linen finish",
                  "Ships to your door"
                ].map((item, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs sm:text-sm text-[#F7F3ED]/80 dark:text-[#0B0B0B]/80">
                    <Check className="w-3 h-3 sm:w-4 sm:h-4 text-[#C9A36A] flex-shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <Link href="/create" className="block">
                <Button 
                  variant="outline"
                  className="w-full font-semibold rounded-full border-[#F7F3ED] dark:border-[#0B0B0B] text-[#F7F3ED] dark:text-[#0B0B0B]"
                  data-testid="button-start-card"
                >
                  Start Free
                </Button>
              </Link>
            </motion.div>
          </div>

          <motion.p 
            className="text-center text-xs sm:text-sm text-[#0B0B0B]/50 dark:text-[#F7F3ED]/50 mt-6 sm:mt-8"
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
          >
            Shipping included. Rush options available.
          </motion.p>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-10 sm:py-16 bg-white dark:bg-[#111]">
        <div className="max-w-3xl mx-auto px-4 sm:px-6">
          <motion.div 
            className="text-center mb-8 sm:mb-12"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold mb-2 sm:mb-4 text-[#0B0B0B] dark:text-[#F7F3ED]">
              Got questions?
            </h2>
          </motion.div>

          <div className="space-y-2 sm:space-y-3">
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

      {/* Final CTA - Emotional */}
      <section className="py-12 sm:py-20 bg-gradient-to-br from-[#C9A36A] to-[#a88a54]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <Heart className="w-10 h-10 sm:w-12 sm:h-12 text-white/80 mx-auto mb-4 sm:mb-6" />
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold mb-3 sm:mb-4 text-white leading-tight">
              They've spent years making everyone else feel special
            </h2>
            <p className="text-white/80 mb-6 sm:mb-8 max-w-xl mx-auto text-sm sm:text-lg">
              Now it's their turn. Create a gift that shows them exactly how loved they are.
            </p>
            <Link href="/create">
              <Button 
                size="lg" 
                className="bg-white text-[#C9A36A] px-6 sm:px-10 font-semibold rounded-full w-full sm:w-auto max-w-xs"
                data-testid="button-final-cta"
              >
                Create Their Moment — Free
                <ArrowRight className="ml-2 w-5 h-5" />
              </Button>
            </Link>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 sm:py-10 bg-[#0B0B0B] dark:bg-[#F7F3ED]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row justify-between items-center gap-4 sm:gap-6">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-full bg-[#C9A36A] flex items-center justify-center">
                <Heart className="w-3 h-3 text-white fill-white" />
              </div>
              <span className="font-semibold text-[#F7F3ED] dark:text-[#0B0B0B]" data-testid="text-footer-logo">103Legacy</span>
            </div>
            <div className="flex flex-col sm:flex-row items-center gap-2 sm:gap-6 text-xs sm:text-sm text-[#F7F3ED]/60 dark:text-[#0B0B0B]/60">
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
