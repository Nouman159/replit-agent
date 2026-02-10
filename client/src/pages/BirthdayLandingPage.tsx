import { useState, useEffect, useRef } from "react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import {
  ArrowRight, Share2, Wand2, Package, Star, Check, X,
  ChevronDown, ChevronUp, Heart, Clock, Users, Monitor,
  Battery, Mail, Phone
} from "lucide-react";
import videoCardFrame from "@assets/video-card-frame.png";
import keepsakeHero from "@/assets/images/keepsake-card-hero.png";
import keepsakeHeld from "@/assets/images/keepsake-card-held.png";
import keepsakeDisplay from "@/assets/images/keepsake-card-display.png";

const fadeInUp = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-40px" },
  transition: { duration: 0.5 },
};

const testimonials = [
  {
    quote: "My mom literally couldn't stop crying. 24 of her closest friends and family all recorded messages. She watches it every single week.",
    author: "Sarah M.",
    relationship: "Gave to her mom for her 75th",
  },
  {
    quote: "I live 2,000 miles from Dad. This card let me bring the whole family together for his 80th. He said it was the best gift he's ever received.",
    author: "David R.",
    relationship: "Gave to his dad for his 80th",
  },
  {
    quote: "The most meaningful gift I have ever received. My family can cherish them forever. I keep it on my nightstand and watch it whenever I miss everyone.",
    author: "Margaret L.",
    relationship: "Received for her 70th birthday",
  },
];

const faqs = [
  {
    q: "How does it work?",
    a: "Create your project in 5 minutes, share a link with family and friends, they record video messages from their phone (no app needed), our AI edits everything with music and captions, and a beautiful keepsake card with an HD screen ships to your door in 2 days.",
  },
  {
    q: "What if people don't record their videos?",
    a: "We send automatic reminders so you don't have to chase anyone down. And even 8-10 videos makes a beautiful, emotional card. The average is 24 contributors per card.",
  },
  {
    q: "How long does the whole process take?",
    a: "Contributors usually need 1-2 weeks to submit their videos. Once your deadline passes, your card compiles and ships within 2 days.",
  },
  {
    q: "What does the card look like?",
    a: "It's a premium keepsake card with a built-in HD screen and rechargeable battery. The video plays automatically when you open it. It's designed to be displayed on a shelf or coffee table, not hidden in a drawer.",
  },
  {
    q: "Is it really worth $149?",
    a: "That's about $6 per contributor for the most meaningful gift you'll ever give. Compare that to a party that costs $500+ and is over in 3 hours, or a photo book that takes 40 hours to make.",
  },
  {
    q: "What occasions is this for?",
    a: "Milestone birthdays are our specialty (60th, 70th, 75th, 80th+), but it works beautifully for retirement, anniversaries, graduations, or any moment that deserves something unforgettable.",
  },
];

export default function BirthdayLandingPage() {
  const [expandedFaq, setExpandedFaq] = useState<number | null>(null);
  const [showStickyCta, setShowStickyCta] = useState(false);
  const heroRef = useRef<HTMLElement>(null);
  const ctaUrl = "/create";

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        setShowStickyCta(!entry.isIntersecting);
      },
      { threshold: 0 }
    );
    if (heroRef.current) observer.observe(heroRef.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    document.title = "103Legacy - Keepsake Video Cards for Milestone Birthdays";
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute("content", "Collect video messages from family and friends. We compile them into a keepsake card with an HD screen. Delivered in 2 days. $149.");
    }
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute("content", "The Gift That Makes Everyone Cry Happy Tears | 103Legacy");
    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc) ogDesc.setAttribute("content", "24 people record video messages. We compile them into a keepsake card with an HD screen. The gift they'll never put down.");
    const ogImage = document.querySelector('meta[property="og:image"]');
    if (ogImage) ogImage.setAttribute("content", "https://103legacy.com/og-default.png");
    const twitterImage = document.querySelector('meta[name="twitter:image"]');
    if (twitterImage) twitterImage.setAttribute("content", "https://103legacy.com/og-default.png");
  }, []);

  return (
    <div className="flex flex-col min-h-screen bg-[#FAF7F2]">
      <style>{`
        .font-serif-display { font-family: 'Playfair Display', Georgia, serif; }
        .bg-warm-cream { background-color: #FAF7F2; }
        .text-warm-dark { color: #1A1A1A; }
        .text-warm-muted { color: #5A5347; }
        .text-warm-light { color: #8A8279; }
        .border-warm { border-color: #E8E0D4; }
        .bg-warm-white { background-color: #FFFFFF; }
        .bg-warm-accent { background-color: #C9A36A; }
        .text-warm-accent { color: #C9A36A; }
        @keyframes float { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-6px)} }
        .animate-float { animation: float 4s ease-in-out infinite; }
      `}</style>

      {/* HEADER */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-[#FAF7F2]/95 backdrop-blur-md border-b border-warm">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex items-center justify-between h-14 sm:h-16">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-warm-accent flex items-center justify-center">
              <Heart className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white fill-white" />
            </div>
            <span className="text-lg sm:text-xl font-semibold tracking-tight text-warm-dark" data-testid="logo-landing">
              103Legacy
            </span>
          </div>
          <Link href={ctaUrl}>
            <Button
              className="bg-warm-accent text-white rounded-full text-sm px-4 sm:px-5 border-[#B8924F]"
              data-testid="button-header-cta"
            >
              Create Their Card
            </Button>
          </Link>
        </div>
      </header>

      {/* SECTION 1: HERO */}
      <section ref={heroRef} className="relative pt-24 pb-12 sm:pt-28 sm:pb-16 lg:pt-32 lg:pb-20">
        <div className="max-w-6xl mx-auto px-5 sm:px-8">
          <div className="flex flex-col lg:flex-row lg:items-center lg:gap-12 xl:gap-16">
            <motion.div
              className="text-center lg:text-left lg:flex-1 lg:max-w-xl"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
            >
              <h1 className="font-serif-display text-[2rem] sm:text-[2.75rem] lg:text-5xl xl:text-[3.25rem] font-bold leading-tight text-warm-dark mb-4 sm:mb-5">
                24 people who love her.
                <br />
                <span className="text-warm-accent">One card she'll never put down.</span>
              </h1>
              <p className="text-base sm:text-lg text-warm-muted mb-6 sm:mb-8 max-w-lg mx-auto lg:mx-0 leading-relaxed">
                We collect video messages from everyone who loves them and deliver it in a
                keepsake card with an HD screen they can hold and rewatch forever.
              </p>
              <div className="flex flex-col items-center lg:items-start gap-3">
                <Link href={ctaUrl}>
                  <Button
                    size="lg"
                    className="bg-warm-accent text-white rounded-full text-base px-8 border-[#B8924F]"
                    data-testid="button-hero-cta"
                  >
                    Create Their Card
                    <ArrowRight className="ml-2 w-5 h-5" />
                  </Button>
                </Link>
                <p className="text-sm text-warm-light flex flex-wrap items-center justify-center lg:justify-start gap-x-3 gap-y-1">
                  <span>200+ families served</span>
                  <span className="text-warm-light/40">|</span>
                  <span>Delivered in 2 days</span>
                  <span className="text-warm-light/40">|</span>
                  <span>No editing required</span>
                </p>
              </div>
            </motion.div>

            <motion.div
              className="mt-10 lg:mt-0 lg:flex-1 flex justify-center"
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
            >
              <div className="relative animate-float">
                <img
                  src={videoCardFrame}
                  alt="103Legacy keepsake video card with HD screen - a physical card you can hold"
                  className="w-[260px] sm:w-[300px] lg:w-[340px] drop-shadow-2xl"
                  data-testid="img-hero-card"
                />
                <div
                  className="absolute rounded-sm overflow-hidden"
                  style={{
                    top: "6%", left: "28%", width: "56%", height: "60%",
                  }}
                >
                  <img
                    src={keepsakeHero}
                    alt="Video playing on the card screen"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* SECTION 2: SOCIAL PROOF BAR */}
      <section className="py-6 sm:py-8 border-y border-warm bg-white/50">
        <div className="max-w-5xl mx-auto px-5 sm:px-8">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6 text-center">
            {[
              { value: "200+", label: "Cards Delivered" },
              { value: "24", label: "Avg. Contributors" },
              { value: "48hrs", label: "Delivery Time" },
              { value: "4.9", label: "Rating", icon: true },
            ].map((stat) => (
              <div key={stat.label} data-testid={`stat-${stat.label.toLowerCase().replace(/\s/g, "-")}`}>
                <div className="text-xl sm:text-2xl font-bold text-warm-dark flex items-center justify-center gap-1">
                  {stat.value}
                  {stat.icon && <Star className="w-4 h-4 text-warm-accent fill-[#C9A36A]" />}
                </div>
                <div className="text-xs sm:text-sm text-warm-light mt-0.5">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 3: HOW IT WORKS */}
      <section className="py-16 sm:py-20 bg-[#FAF7F2]">
        <div className="max-w-5xl mx-auto px-5 sm:px-8">
          <motion.div className="text-center mb-12 sm:mb-14" {...fadeInUp}>
            <h2 className="font-serif-display text-2xl sm:text-3xl lg:text-4xl font-bold text-warm-dark mb-3">
              Here's all you do
            </h2>
            <p className="text-warm-muted max-w-md mx-auto">
              Five minutes of your time. Zero editing skills needed.
            </p>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-8 lg:gap-12">
            {[
              {
                icon: Share2,
                step: "1",
                title: "Send a link",
                desc: "Create your project and share one link with family and friends. They record a video message from their phone — no app needed.",
              },
              {
                icon: Wand2,
                step: "2",
                title: "We handle the rest",
                desc: "Our AI professionally edits every video with music, captions, and transitions. You don't touch a thing.",
              },
              {
                icon: Package,
                step: "3",
                title: "They open it and cry",
                desc: "A beautiful keepsake card with an HD screen arrives at your door in 2 days. They open it, and the video plays automatically.",
              },
            ].map((item, i) => (
              <motion.div
                key={i}
                className="text-center relative"
                {...fadeInUp}
                transition={{ duration: 0.5, delay: i * 0.12 }}
              >
                {i < 2 && (
                  <div className="hidden md:block absolute top-8 left-[60%] w-[80%] h-[2px] bg-gradient-to-r from-[#C9A36A]/30 to-transparent" />
                )}
                <div className="w-16 h-16 mx-auto rounded-full bg-[#C9A36A]/10 flex items-center justify-center mb-4 relative">
                  <item.icon className="w-7 h-7 text-warm-accent" />
                  <span className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-warm-accent text-white text-xs font-bold flex items-center justify-center">
                    {item.step}
                  </span>
                </div>
                <h3 className="text-lg font-semibold text-warm-dark mb-2">{item.title}</h3>
                <p className="text-warm-muted text-sm leading-relaxed max-w-xs mx-auto">{item.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 4: PRODUCT SHOWCASE */}
      <section className="py-16 sm:py-20 bg-white">
        <div className="max-w-5xl mx-auto px-5 sm:px-8">
          <motion.div className="text-center mb-12" {...fadeInUp}>
            <h2 className="font-serif-display text-2xl sm:text-3xl lg:text-4xl font-bold text-warm-dark mb-3">
              A gift they can hold
            </h2>
            <p className="text-warm-muted max-w-lg mx-auto">
              Not another digital file. A real, physical keepsake card with a built-in HD screen.
            </p>
          </motion.div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 mb-10">
            {[
              { src: keepsakeHero, alt: "Keepsake video card on coffee table" },
              { src: keepsakeHeld, alt: "Card being held showing the video screen" },
              { src: keepsakeDisplay, alt: "Card displayed on a shelf with family photos" },
            ].map((img, i) => (
              <motion.div
                key={i}
                className="rounded-md overflow-hidden aspect-[4/3]"
                {...fadeInUp}
                transition={{ duration: 0.5, delay: i * 0.1 }}
              >
                <img
                  src={img.src}
                  alt={img.alt}
                  className="w-full h-full object-cover"
                  loading="lazy"
                  data-testid={`img-product-${i}`}
                />
              </motion.div>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6">
            {[
              { icon: Monitor, label: "HD Screen" },
              { icon: Battery, label: "Rechargeable" },
              { icon: Package, label: "Premium Build" },
              { icon: Heart, label: "Designed to Display" },
            ].map((feat) => (
              <div key={feat.label} className="flex flex-col items-center gap-2 py-3 text-center">
                <feat.icon className="w-6 h-6 text-warm-accent" />
                <span className="text-sm font-medium text-warm-dark">{feat.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 5: EMOTIONAL HOOK */}
      <section className="py-14 sm:py-18 bg-[#FAF7F2]">
        <div className="max-w-3xl mx-auto px-6 sm:px-8 text-center">
          <motion.div {...fadeInUp}>
            <p className="font-serif-display text-xl sm:text-2xl lg:text-[1.75rem] leading-relaxed text-warm-dark">
              Gift cards get spent. Photo albums collect dust. But a keepsake card with 24 video
              messages from everyone who loves them? That's the gift they pull out on a random
              Tuesday when they need to remember how loved they are.
            </p>
            <div className="w-12 h-[2px] bg-warm-accent mx-auto mt-8" />
          </motion.div>
        </div>
      </section>

      {/* SECTION 6: TESTIMONIALS */}
      <section className="py-16 sm:py-20 bg-white">
        <div className="max-w-5xl mx-auto px-5 sm:px-8">
          <motion.div className="text-center mb-12" {...fadeInUp}>
            <h2 className="font-serif-display text-2xl sm:text-3xl lg:text-4xl font-bold text-warm-dark mb-3">
              The reviews speak for themselves
            </h2>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-6">
            {testimonials.map((t, i) => (
              <motion.div
                key={i}
                className="rounded-md border border-warm p-6 sm:p-7 bg-[#FAF7F2]"
                {...fadeInUp}
                transition={{ duration: 0.5, delay: i * 0.1 }}
              >
                <div className="flex gap-0.5 mb-4">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star key={s} className="w-4 h-4 text-warm-accent fill-[#C9A36A]" />
                  ))}
                </div>
                <p className="text-warm-dark text-sm sm:text-[0.935rem] leading-relaxed mb-5 italic">
                  "{t.quote}"
                </p>
                <div>
                  <p className="font-semibold text-warm-dark text-sm">{t.author}</p>
                  <p className="text-warm-light text-xs mt-0.5">{t.relationship}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 7: COMPARISON TABLE */}
      <section className="py-16 sm:py-20 bg-[#FAF7F2]">
        <div className="max-w-4xl mx-auto px-5 sm:px-8">
          <motion.div className="text-center mb-10 sm:mb-12" {...fadeInUp}>
            <h2 className="font-serif-display text-2xl sm:text-3xl lg:text-4xl font-bold text-warm-dark mb-3">
              Why not just make a video yourself?
            </h2>
            <p className="text-warm-muted max-w-lg mx-auto">
              You could. But here's what that actually looks like.
            </p>
          </motion.div>

          <motion.div className="overflow-x-auto -mx-5 px-5 sm:mx-0 sm:px-0" {...fadeInUp}>
            <table className="w-full text-left text-sm border-collapse min-w-[540px]">
              <thead>
                <tr className="border-b-2 border-warm">
                  <th className="py-3 pr-3 text-warm-light font-medium w-[140px]" />
                  <th className="py-3 px-3 font-semibold text-warm-dark bg-[#C9A36A]/5 rounded-t-md">
                    <span className="text-warm-accent font-bold">103Legacy</span>
                  </th>
                  <th className="py-3 px-3 font-medium text-warm-muted">DIY Video</th>
                  <th className="py-3 px-3 font-medium text-warm-muted">Gift Card</th>
                  <th className="py-3 px-3 font-medium text-warm-muted">Photo Book</th>
                </tr>
              </thead>
              <tbody>
                {[
                  { label: "Your time", values: ["5 minutes", "10+ hours", "2 minutes", "40+ hours"] },
                  {
                    label: "Group contribution",
                    values: [true, "Hard", false, false],
                  },
                  { label: "Physical keepsake", values: [true, false, false, true] },
                  { label: "Professional editing", values: [true, false, null, false] },
                  { label: "Emotional impact", values: ["high", "varies", "low", "medium"] },
                  { label: "Price", values: ["$149", "Free*", "$50", "$200+"] },
                ].map((row, ri) => (
                  <tr key={ri} className="border-b border-warm/60">
                    <td className="py-3 pr-3 font-medium text-warm-dark whitespace-nowrap">{row.label}</td>
                    {row.values.map((val, ci) => (
                      <td
                        key={ci}
                        className={`py-3 px-3 ${ci === 0 ? "bg-[#C9A36A]/5 font-semibold text-warm-dark" : "text-warm-muted"}`}
                      >
                        {val === true ? (
                          <Check className="w-5 h-5 text-green-600" />
                        ) : val === false ? (
                          <X className="w-5 h-5 text-warm-light/50" />
                        ) : val === null ? (
                          <span className="text-warm-light">N/A</span>
                        ) : (
                          <span>{val}</span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-xs text-warm-light mt-3 text-center">
              *DIY is "free" until you count the 10+ hours of editing, chasing people for videos, and the stress.
            </p>
          </motion.div>
        </div>
      </section>

      {/* SECTION 8: FAQ */}
      <section className="py-16 sm:py-20 bg-white">
        <div className="max-w-3xl mx-auto px-5 sm:px-8">
          <motion.div className="text-center mb-10 sm:mb-12" {...fadeInUp}>
            <h2 className="font-serif-display text-2xl sm:text-3xl lg:text-4xl font-bold text-warm-dark mb-3">
              Questions? We've got answers.
            </h2>
          </motion.div>

          <div className="space-y-2">
            {faqs.map((faq, i) => (
              <motion.div
                key={i}
                className="border border-warm rounded-md"
                {...fadeInUp}
                transition={{ duration: 0.4, delay: i * 0.05 }}
              >
                <button
                  className="w-full flex items-center justify-between gap-3 px-5 py-4 text-left"
                  onClick={() => setExpandedFaq(expandedFaq === i ? null : i)}
                  data-testid={`button-faq-${i}`}
                >
                  <span className="font-medium text-warm-dark text-sm sm:text-base">{faq.q}</span>
                  {expandedFaq === i ? (
                    <ChevronUp className="w-4 h-4 text-warm-light flex-shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-warm-light flex-shrink-0" />
                  )}
                </button>
                {expandedFaq === i && (
                  <div className="px-5 pb-4 text-warm-muted text-sm leading-relaxed">
                    {faq.a}
                  </div>
                )}
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 9: FINAL CTA */}
      <section className="py-16 sm:py-20 bg-[#1A1A1A]">
        <div className="max-w-3xl mx-auto px-5 sm:px-8 text-center">
          <motion.div {...fadeInUp}>
            <h2 className="font-serif-display text-2xl sm:text-3xl lg:text-4xl font-bold text-white mb-4 leading-tight">
              Their birthday is coming.
              <br className="hidden sm:block" />{" "}
              Don't let it pass without doing something unforgettable.
            </h2>
            <p className="text-white/60 mb-8 text-base sm:text-lg">
              Create your card in 5 minutes. Delivered in 2 days.
            </p>
            <Link href={ctaUrl}>
              <Button
                size="lg"
                className="bg-warm-accent text-white rounded-full text-base px-8 border-[#B8924F]"
                data-testid="button-final-cta"
              >
                Create Their Card
                <ArrowRight className="ml-2 w-5 h-5" />
              </Button>
            </Link>
            <p className="text-white/40 text-sm mt-4">
              No editing required. We handle everything.
            </p>
          </motion.div>
        </div>
      </section>

      {/* SECTION 10: FOOTER */}
      <footer className="py-10 sm:py-12 bg-[#141414] border-t border-white/5">
        <div className="max-w-5xl mx-auto px-5 sm:px-8">
          <div className="flex flex-col sm:flex-row items-center sm:items-start justify-between gap-6">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full bg-warm-accent flex items-center justify-center">
                <Heart className="w-3.5 h-3.5 text-white fill-white" />
              </div>
              <span className="text-lg font-semibold text-white/90">103Legacy</span>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm text-white/50">
              <Link href="/how-it-works" className="hover:text-white/80 transition-colors">How It Works</Link>
              <Link href="/faq" className="hover:text-white/80 transition-colors">FAQ</Link>
              <Link href="/contact" className="hover:text-white/80 transition-colors">Contact</Link>
              <Link href="/pricing" className="hover:text-white/80 transition-colors">Pricing</Link>
            </div>
          </div>
          <div className="mt-6 pt-6 border-t border-white/5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-white/30">
            <span>&copy; {new Date().getFullYear()} 103Legacy. All rights reserved.</span>
            <div className="flex items-center gap-4">
              <a href="mailto:hello@103legacy.com" className="flex items-center gap-1 hover:text-white/50 transition-colors">
                <Mail className="w-3 h-3" /> hello@103legacy.com
              </a>
            </div>
          </div>
        </div>
      </footer>

      {/* STICKY MOBILE CTA */}
      <div
        className={`fixed bottom-0 left-0 right-0 z-50 p-3 bg-[#FAF7F2]/95 backdrop-blur-md border-t border-warm transition-transform duration-300 lg:hidden ${
          showStickyCta ? "translate-y-0" : "translate-y-full"
        }`}
      >
        <Link href={ctaUrl} className="block">
          <Button
            className="w-full bg-warm-accent text-white rounded-full text-base py-3 border-[#B8924F]"
            data-testid="button-sticky-cta"
          >
            Create Their Card
            <ArrowRight className="ml-2 w-5 h-5" />
          </Button>
        </Link>
      </div>
    </div>
  );
}
