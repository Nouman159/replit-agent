import { useState } from "react";
import { Link, useLocation } from "wouter";
import {
  ArrowRight, Heart, Check, ChevronDown, ChevronUp,
  Star, Sparkles, Truck, Shield
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";

const faqs = [
  {
    q: "Do contributors need an app?",
    a: "No. They just tap the link you share and record from their phone's browser. No downloads, no accounts."
  },
  {
    q: "How many people can contribute?",
    a: "As many as you want! Most projects get 15-30 videos, but there's no limit."
  },
  {
    q: "How long does it take?",
    a: "Once your deadline passes, we compile within 24-48 hours. Video cards ship within 2 days."
  },
  {
    q: "Can I preview before it ships?",
    a: "Yes! You'll see a digital preview to approve before we load it onto the card and ship."
  },
  {
    q: "What if I need it sooner?",
    a: "We offer rush options! Contact us and we'll do everything we can to meet your timeline."
  },
  {
    q: "Is it really worth $149?",
    a: "That's about $6 per contributor for the most meaningful gift you'll ever give. Compare to a party that costs $500+ and is over in 3 hours."
  },
];

export default function LandingVisual() {
  const [, setLocation] = useLocation();
  const [expandedFaq, setExpandedFaq] = useState<number | null>(null);

  const handleStart = () => setLocation("/create");

  return (
    <div className="flex flex-col min-h-screen bg-white dark:bg-[#0B0B0B]">
      {/* Minimal header */}
      <header className="fixed top-0 left-0 right-0 z-[999] bg-white/90 dark:bg-[#0B0B0B]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between h-14">
          <Link href="/">
            <span className="text-sm sm:text-base font-semibold tracking-[0.15em] uppercase text-[#0B0B0B] dark:text-[#F7F3ED] cursor-pointer" data-testid="text-logo">
              103Legacy
            </span>
          </Link>
          <Button
            onClick={handleStart}
            className="bg-[#0B0B0B] dark:bg-[#F7F3ED] text-white dark:text-[#0B0B0B] rounded-full px-5 text-sm font-medium"
            data-testid="button-start-header"
          >
            Create Your Gift
          </Button>
        </div>
      </header>

      {/* HERO - Full bleed lifestyle image */}
      <section className="relative min-h-[90vh] sm:min-h-[95vh] flex items-center justify-center overflow-hidden">
        <img
          src="/images/landing-hero-lifestyle.png"
          alt="Family watching video gift card together"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/15 to-black/50" />

        <div className="relative z-10 text-center px-5 max-w-3xl mx-auto">
          <motion.h1
            className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-bold text-white mb-6 leading-[1.1]"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
          >
            Video Gifts, <span className="italic">Reinvented</span>
          </motion.h1>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.2 }}
          >
            <Button
              onClick={handleStart}
              size="lg"
              className="bg-white/95 text-[#0B0B0B] text-base px-10 py-6 rounded-full shadow-xl font-medium backdrop-blur-sm"
              data-testid="button-start-hero"
            >
              Create Your Gift
            </Button>
          </motion.div>
        </div>

        <motion.div
          className="absolute bottom-8 left-1/2 -translate-x-1/2"
          animate={{ y: [0, 8, 0] }}
          transition={{ repeat: Infinity, duration: 2 }}
        >
          <ChevronDown className="w-6 h-6 text-white/60" />
        </motion.div>
      </section>

      {/* Trust bar */}
      <section className="py-8 bg-[#FAFAFA] dark:bg-[#111] border-y border-black/5 dark:border-white/5">
        <div className="max-w-4xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-center gap-6 sm:gap-14">
          <div className="flex items-center gap-2">
            <div className="flex gap-0.5">
              {[1, 2, 3, 4, 5].map(i => (
                <Star key={i} className="w-3.5 h-3.5 text-[#C9A36A] fill-[#C9A36A]" />
              ))}
            </div>
            <span className="text-sm text-[#0B0B0B]/50 dark:text-[#F7F3ED]/50">4.9/5 rating</span>
          </div>
          <span className="text-sm text-[#0B0B0B]/50 dark:text-[#F7F3ED]/50">
            200+ cards delivered
          </span>
          <span className="text-sm text-[#0B0B0B]/50 dark:text-[#F7F3ED]/50">
            Ships in 2 days
          </span>
        </div>
      </section>

      {/* FEATURE 1 - How it starts: large image + text */}
      <section className="py-0 bg-white dark:bg-[#0B0B0B]">
        <div className="grid md:grid-cols-2 min-h-[70vh]">
          <motion.div
            className="relative overflow-hidden"
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8 }}
          >
            <img
              src="/images/landing-record-phone.png"
              alt="Recording a heartfelt video message on phone"
              className="w-full h-full object-cover min-h-[50vh] md:min-h-0"
            />
          </motion.div>
          <motion.div
            className="flex items-center justify-center px-8 sm:px-12 lg:px-20 py-16 md:py-0"
            initial={{ opacity: 0, x: 30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.15 }}
          >
            <div className="max-w-md">
              <p className="text-sm font-medium tracking-[0.12em] uppercase text-[#C9A36A] mb-4">Step 1</p>
              <h2 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-bold text-[#0B0B0B] dark:text-[#F7F3ED] mb-5 leading-tight"
                style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
              >
                Share one link
              </h2>
              <p className="text-[#0B0B0B]/60 dark:text-[#F7F3ED]/60 text-lg leading-relaxed">
                Friends and family record heartfelt video messages directly from their phone.
                No app, no account — just tap and record.
              </p>
            </div>
          </motion.div>
        </div>
      </section>

      {/* FEATURE 2 - We handle everything: text + image */}
      <section className="py-0 bg-[#FAFAFA] dark:bg-[#111]">
        <div className="grid md:grid-cols-2 min-h-[70vh]">
          <motion.div
            className="flex items-center justify-center px-8 sm:px-12 lg:px-20 py-16 md:py-0 order-2 md:order-1"
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.15 }}
          >
            <div className="max-w-md">
              <p className="text-sm font-medium tracking-[0.12em] uppercase text-[#C9A36A] mb-4">Step 2</p>
              <h2 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-bold text-[#0B0B0B] dark:text-[#F7F3ED] mb-5 leading-tight"
                style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
              >
                We handle the rest
              </h2>
              <p className="text-[#0B0B0B]/60 dark:text-[#F7F3ED]/60 text-lg leading-relaxed">
                Our AI professionally edits every video with music, captions, and smooth transitions. You don't touch a thing.
              </p>
            </div>
          </motion.div>
          <motion.div
            className="relative overflow-hidden order-1 md:order-2"
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8 }}
          >
            <div className="w-full h-full min-h-[50vh] md:min-h-0 bg-[#0B0B0B] flex items-center justify-center">
              <div className="text-center px-8">
                <Sparkles className="w-16 h-16 text-[#C9A36A] mx-auto mb-6" />
                <p className="text-white text-2xl sm:text-3xl font-bold mb-3" style={{ fontFamily: "'Playfair Display', Georgia, serif" }}>
                  Professional Compilation
                </p>
                <p className="text-white/50 text-base">Captions, music & smooth transitions</p>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* FEATURE 3 - The keepsake: large image + text */}
      <section className="py-0 bg-white dark:bg-[#0B0B0B]">
        <div className="grid md:grid-cols-2 min-h-[70vh]">
          <motion.div
            className="relative overflow-hidden"
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8 }}
          >
            <img
              src="/images/landing-card-shelf.png"
              alt="Premium video card displayed on shelf as keepsake"
              className="w-full h-full object-cover min-h-[50vh] md:min-h-0"
            />
          </motion.div>
          <motion.div
            className="flex items-center justify-center px-8 sm:px-12 lg:px-20 py-16 md:py-0"
            initial={{ opacity: 0, x: 30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.15 }}
          >
            <div className="max-w-md">
              <p className="text-sm font-medium tracking-[0.12em] uppercase text-[#C9A36A] mb-4">Step 3</p>
              <h2 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-bold text-[#0B0B0B] dark:text-[#F7F3ED] mb-5 leading-tight"
                style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
              >
                A gift they'll keep forever
              </h2>
              <p className="text-[#0B0B0B]/60 dark:text-[#F7F3ED]/60 text-lg leading-relaxed">
                A premium keepsake card with a built-in HD screen arrives at your door in 2 days.
                A physical gift they can hold, display, and rewatch whenever they want.
              </p>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Full-bleed emotional image with headline */}
      <section className="relative min-h-[60vh] sm:min-h-[70vh] flex items-center justify-center overflow-hidden">
        <img
          src="/images/landing-reaction.png"
          alt="Grandmother reacting with tears of joy"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-black/30 to-black/60" />
        <div className="relative z-10 text-center px-5 max-w-3xl mx-auto">
          <motion.h2
            className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-bold text-white leading-tight"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7 }}
          >
            They open it. <span className="italic">They cry.</span>
          </motion.h2>
        </div>
      </section>

      {/* Mid CTA */}
      <section className="py-16 sm:py-20 bg-white dark:bg-[#0B0B0B]">
        <div className="max-w-2xl mx-auto text-center px-5">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#0B0B0B] dark:text-[#F7F3ED] mb-3"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
          >
            Takes 5 minutes to set up
          </h2>
          <p className="text-[#0B0B0B]/50 dark:text-[#F7F3ED]/50 mb-8">
            Free to start. Only pay when you're ready.
          </p>
          <Button
            onClick={handleStart}
            size="lg"
            className="bg-[#0B0B0B] dark:bg-[#F7F3ED] text-white dark:text-[#0B0B0B] text-base px-10 py-6 rounded-full font-medium"
            data-testid="button-start-mid"
          >
            Create Your Gift
            <ArrowRight className="ml-2 w-5 h-5" />
          </Button>
        </div>
      </section>

      {/* Pricing - Clean cards */}
      <section className="py-20 sm:py-28 bg-[#FAFAFA] dark:bg-[#111]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <motion.div
            className="text-center mb-14"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-3xl sm:text-4xl font-bold text-[#0B0B0B] dark:text-[#F7F3ED] mb-3"
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            >
              Choose your package
            </h2>
            <p className="text-[#0B0B0B]/50 dark:text-[#F7F3ED]/50">
              Start free. Only pay when you're ready.
            </p>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-5">
            <motion.div
              className="bg-white dark:bg-[#1a1a1a] rounded-2xl p-7 flex flex-col"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
            >
              <div className="mb-6">
                <h3 className="text-lg font-bold text-[#0B0B0B] dark:text-[#F7F3ED]">Standard</h3>
                <p className="text-sm text-[#0B0B0B]/40 dark:text-[#F7F3ED]/40 mt-0.5">Digital montage</p>
              </div>
              <div className="mb-6">
                <span className="text-4xl font-bold text-[#0B0B0B] dark:text-[#F7F3ED]">$20</span>
              </div>
              <ul className="space-y-3 mb-8 flex-1">
                {["Vertical video montage", "Unlimited contributors", "Digital download", "Basic transitions"].map((item, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-[#0B0B0B]/70 dark:text-[#F7F3ED]/70">
                    <Check className="w-4 h-4 text-[#C9A36A] flex-shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <Button
                onClick={handleStart}
                variant="outline"
                className="w-full rounded-full"
                data-testid="button-pricing-standard"
              >
                Start Free
              </Button>
            </motion.div>

            <motion.div
              className="bg-white dark:bg-[#1a1a1a] rounded-2xl p-7 border-2 border-[#C9A36A] relative flex flex-col"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
            >
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-[#C9A36A] text-white text-xs font-bold px-3 py-1 rounded-full">
                POPULAR
              </div>
              <div className="mb-6">
                <h3 className="text-lg font-bold text-[#0B0B0B] dark:text-[#F7F3ED]">Pro Edit</h3>
                <p className="text-sm text-[#0B0B0B]/40 dark:text-[#F7F3ED]/40 mt-0.5">Professional polish</p>
              </div>
              <div className="mb-6">
                <span className="text-4xl font-bold text-[#0B0B0B] dark:text-[#F7F3ED]">$35</span>
              </div>
              <ul className="space-y-3 mb-8 flex-1">
                {["Everything in Standard", "Professional captions", "Background music", "Smooth transitions", "Color correction"].map((item, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-[#0B0B0B]/70 dark:text-[#F7F3ED]/70">
                    <Check className="w-4 h-4 text-[#C9A36A] flex-shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <Button
                onClick={handleStart}
                className="w-full bg-[#C9A36A] text-white rounded-full"
                data-testid="button-pricing-pro"
              >
                Start Free
              </Button>
            </motion.div>

            <motion.div
              className="bg-[#0B0B0B] dark:bg-[#F7F3ED] rounded-2xl p-7 flex flex-col"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.2 }}
            >
              <div className="mb-6">
                <h3 className="text-lg font-bold text-[#F7F3ED] dark:text-[#0B0B0B]">Video Card</h3>
                <p className="text-sm text-[#F7F3ED]/40 dark:text-[#0B0B0B]/40 mt-0.5">Premium keepsake</p>
              </div>
              <div className="mb-6">
                <span className="text-4xl font-bold text-[#F7F3ED] dark:text-[#0B0B0B]">$100</span>
              </div>
              <ul className="space-y-3 mb-8 flex-1">
                {["Physical video card", "1080p embedded screen", "Includes Pro Edit", "Beautiful linen finish", "Ships to your door"].map((item, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-[#F7F3ED]/70 dark:text-[#0B0B0B]/70">
                    <Check className="w-4 h-4 text-[#C9A36A] flex-shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <Button
                onClick={handleStart}
                variant="outline"
                className="w-full rounded-full border-[#F7F3ED]/30 dark:border-[#0B0B0B]/30 text-[#F7F3ED] dark:text-[#0B0B0B]"
                data-testid="button-pricing-card"
              >
                Start Free
              </Button>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Testimonials - Clean grid */}
      <section className="py-20 sm:py-28 bg-white dark:bg-[#0B0B0B]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <motion.div
            className="text-center mb-14"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-3xl sm:text-4xl font-bold text-[#0B0B0B] dark:text-[#F7F3ED]"
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            >
              Real reactions, real tears
            </h2>
          </motion.div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[
              { quote: "My mom couldn't stop crying. 24 of her closest friends all recorded messages. Pure magic.", author: "Sarah M.", occasion: "Mom's 60th Birthday" },
              { quote: "I have zero editing skills. This made it SO easy. I just shared one link and everything was handled.", author: "Michael T.", occasion: "Dad's Retirement" },
              { quote: "The video card is beautiful. It feels like a real keepsake. Grandma watches it every single day.", author: "Jennifer K.", occasion: "Grandma's 80th" },
              { quote: "Our whole family is spread across 4 countries. This was the only way we could all be 'together' for Dad's birthday.", author: "David R.", occasion: "Dad's 70th" },
              { quote: "Set it up at breakfast, had 15 videos by dinner. The easiest gift I've ever organized.", author: "Emily L.", occasion: "Best friend's wedding" },
              { quote: "He said it was the most thoughtful gift he's ever received. Worth every penny.", author: "Rachel S.", occasion: "Husband's 40th" },
            ].map((item, i) => (
              <motion.div
                key={i}
                className="bg-[#FAFAFA] dark:bg-[#1a1a1a] rounded-xl p-6"
                initial={{ opacity: 0, y: 15 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.05 }}
                data-testid={`testimonial-${i}`}
              >
                <div className="flex gap-0.5 mb-4">
                  {[1, 2, 3, 4, 5].map(j => (
                    <Star key={j} className="w-3.5 h-3.5 text-[#C9A36A] fill-[#C9A36A]" />
                  ))}
                </div>
                <p className="text-[0.94rem] text-[#0B0B0B] dark:text-[#F7F3ED] mb-5 leading-relaxed">
                  "{item.quote}"
                </p>
                <div>
                  <p className="text-sm font-semibold text-[#0B0B0B] dark:text-[#F7F3ED]">{item.author}</p>
                  <p className="text-xs text-[#C9A36A] mt-0.5">{item.occasion}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* We've Got You Covered - trust signals */}
      <section className="py-16 sm:py-20 bg-[#FAFAFA] dark:bg-[#111]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <motion.h2
            className="text-2xl sm:text-3xl font-bold text-center text-[#0B0B0B] dark:text-[#F7F3ED] mb-12"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            We've got you covered
          </motion.h2>

          <div className="grid sm:grid-cols-3 gap-8 text-center">
            {[
              { icon: Truck, title: "Fast Delivery", desc: "Ships in 2 days after compilation" },
              { icon: Star, title: "Rated 4.9/5", desc: "Loved by hundreds of families" },
              { icon: Shield, title: "Satisfaction Guaranteed", desc: "Not satisfied? Get a full refund" },
            ].map((item, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 15 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
              >
                <item.icon className="w-8 h-8 text-[#C9A36A] mx-auto mb-3" />
                <h3 className="font-semibold text-[#0B0B0B] dark:text-[#F7F3ED] mb-1">{item.title}</h3>
                <p className="text-sm text-[#0B0B0B]/50 dark:text-[#F7F3ED]/50">{item.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-20 sm:py-28 bg-white dark:bg-[#0B0B0B]">
        <div className="max-w-2xl mx-auto px-4 sm:px-6">
          <motion.div
            className="text-center mb-12"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-3xl sm:text-4xl font-bold text-[#0B0B0B] dark:text-[#F7F3ED]"
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            >
              FAQs
            </h2>
          </motion.div>

          <div className="space-y-0">
            {faqs.map((item, i) => (
              <div
                key={i}
                className="border-b border-[#0B0B0B]/8 dark:border-[#F7F3ED]/8"
              >
                <button
                  onClick={() => setExpandedFaq(expandedFaq === i ? null : i)}
                  className="w-full flex items-center justify-between py-5 text-left"
                  data-testid={`faq-toggle-${i}`}
                >
                  <span className="font-medium text-[#0B0B0B] dark:text-[#F7F3ED] pr-4">{item.q}</span>
                  {expandedFaq === i ? (
                    <ChevronUp className="w-5 h-5 text-[#0B0B0B]/30 dark:text-[#F7F3ED]/30 flex-shrink-0" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-[#0B0B0B]/30 dark:text-[#F7F3ED]/30 flex-shrink-0" />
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
                      <p className="pb-5 text-sm text-[#0B0B0B]/60 dark:text-[#F7F3ED]/60 leading-relaxed">
                        {item.a}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA - Full bleed gradient */}
      <section className="relative py-28 sm:py-36 overflow-hidden">
        <div className="absolute inset-0 bg-[#0B0B0B]" />
        <div className="relative z-10 max-w-3xl mx-auto text-center px-5">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-white mb-5 leading-tight"
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            >
              Imagine their face when they <span className="italic">see it</span>
            </h2>
            <p className="text-white/50 text-lg mb-8 max-w-xl mx-auto">
              All their favorite people, all in one place, all for them.
            </p>
            <Button
              onClick={handleStart}
              size="lg"
              className="bg-white text-[#0B0B0B] text-base px-10 py-6 rounded-full font-medium shadow-xl"
              data-testid="button-final-cta"
            >
              Create Your Gift
              <ArrowRight className="ml-2 w-5 h-5" />
            </Button>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-10 bg-[#0B0B0B] dark:bg-[#F7F3ED] border-t border-white/5 dark:border-black/5">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row justify-between items-center gap-6">
            <span className="text-sm font-semibold tracking-[0.12em] uppercase text-[#F7F3ED] dark:text-[#0B0B0B]" data-testid="text-footer-logo">
              103Legacy
            </span>
            <div className="flex items-center gap-6 text-sm text-[#F7F3ED]/40 dark:text-[#0B0B0B]/40">
              <a href="mailto:support@103legacy.com" className="hover:text-[#C9A36A] transition-colors" data-testid="link-email-support">
                support@103legacy.com
              </a>
              <span>&copy; {new Date().getFullYear()} 103Legacy</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
