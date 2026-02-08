import { useState } from "react";
import { Link, useLocation } from "wouter";
import { 
  ArrowRight, Heart, Check, ChevronDown, ChevronUp,
  Star, Users, Sparkles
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
    a: "Once your deadline passes, we compile within 24-48 hours. Video cards ship within 5-7 days."
  },
  {
    q: "Can I preview before it ships?",
    a: "Yes! You'll see a digital preview to approve before we load it onto the card and ship."
  },
  {
    q: "What if I need it sooner?",
    a: "We offer rush options! Contact us and we'll do everything we can to meet your timeline."
  },
];

export default function LandingVisual() {
  const [, setLocation] = useLocation();
  const [expandedFaq, setExpandedFaq] = useState<number | null>(null);

  const handleStart = () => setLocation("/create");

  return (
    <div className="flex flex-col min-h-screen bg-white dark:bg-[#0B0B0B]">
      {/* Sticky Header */}
      <header className="fixed top-0 left-0 right-0 z-[999] bg-white/95 dark:bg-[#0B0B0B]/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between h-14">
          <Link href="/">
            <span className="text-lg font-semibold tracking-tight text-[#0B0B0B] dark:text-[#F7F3ED] cursor-pointer" data-testid="text-logo">
              103LEGACY
            </span>
          </Link>
          <Button 
            onClick={handleStart}
            className="bg-[#C9A36A] text-white rounded-full px-5"
            data-testid="button-start-header"
          >
            Start Your Gift
          </Button>
        </div>
      </header>

      {/* Hero - Full bleed image with dark wash */}
      <section className="relative min-h-[85vh] sm:min-h-[90vh] flex items-center justify-center overflow-hidden">
        <img
          src="/images/hero-reaction.png"
          alt="Woman reacting emotionally to a video gift"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/30 to-black/60" />
        
        <div className="relative z-10 text-center px-4 max-w-3xl mx-auto">
          <motion.h1
            className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-bold text-white mb-6 leading-tight"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
          >
            Group Video Gifts,{" "}
            <span className="italic">Reinvented</span>
          </motion.h1>
          
          <motion.p
            className="text-lg sm:text-xl text-white/80 mb-8 max-w-xl mx-auto"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.15 }}
          >
            Collect video messages from everyone they love.
            We turn them into one beautiful keepsake.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.3 }}
          >
            <Button
              onClick={handleStart}
              size="lg"
              className="bg-white text-[#0B0B0B] text-base px-8 py-6 rounded-full shadow-xl font-semibold"
              data-testid="button-start-hero"
            >
              Create Your Gift
            </Button>
          </motion.div>
        </div>

        {/* Scroll indicator */}
        <motion.div
          className="absolute bottom-8 left-1/2 -translate-x-1/2"
          animate={{ y: [0, 8, 0] }}
          transition={{ repeat: Infinity, duration: 2 }}
        >
          <ChevronDown className="w-6 h-6 text-white/60" />
        </motion.div>
      </section>

      {/* Social proof bar */}
      <section className="py-6 bg-[#F7F3ED] dark:bg-[#111] border-y border-black/5 dark:border-white/5">
        <div className="max-w-4xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-center gap-6 sm:gap-12">
          <div className="flex items-center gap-2">
            <div className="flex gap-0.5">
              {[1,2,3,4,5].map(i => (
                <Star key={i} className="w-4 h-4 text-[#C9A36A] fill-[#C9A36A]" />
              ))}
            </div>
            <span className="text-sm text-[#0B0B0B]/60 dark:text-[#F7F3ED]/60">4.9/5 rating</span>
          </div>
          <div className="text-sm text-[#0B0B0B]/60 dark:text-[#F7F3ED]/60 flex items-center gap-2">
            <Users className="w-4 h-4" />
            Trusted by thousands of families
          </div>
          <div className="text-sm text-[#0B0B0B]/60 dark:text-[#F7F3ED]/60 flex items-center gap-2">
            <Heart className="w-4 h-4 text-[#C9A36A]" />
            Every occasion
          </div>
        </div>
      </section>

      {/* How It Works - Visual steps with images */}
      <section className="py-20 sm:py-28 bg-white dark:bg-[#0B0B0B]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <motion.div
            className="text-center mb-16"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-3xl sm:text-4xl font-bold text-[#0B0B0B] dark:text-[#F7F3ED] mb-3">
              Dead Simple
            </h2>
            <p className="text-[#0B0B0B]/60 dark:text-[#F7F3ED]/60 max-w-md mx-auto">
              No editing skills. No app downloads. Just share a link.
            </p>
          </motion.div>

          {/* Step 1 - Image left, text right */}
          <div className="grid md:grid-cols-2 gap-8 md:gap-16 items-center mb-20 sm:mb-28">
            <motion.div
              className="relative rounded-2xl overflow-hidden aspect-[4/3]"
              initial={{ opacity: 0, x: -30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
            >
              <img
                src="/images/recording-phone.png"
                alt="Recording a video message on phone"
                className="w-full h-full object-cover"
              />
            </motion.div>
            <motion.div
              initial={{ opacity: 0, x: 30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: 0.1 }}
            >
              <div className="w-10 h-10 rounded-full bg-[#C9A36A] flex items-center justify-center mb-4">
                <span className="text-white font-bold">1</span>
              </div>
              <h3 className="text-2xl sm:text-3xl font-bold text-[#0B0B0B] dark:text-[#F7F3ED] mb-3">
                Share one link
              </h3>
              <p className="text-[#0B0B0B]/70 dark:text-[#F7F3ED]/70 text-lg leading-relaxed">
                Friends and family record heartfelt video messages directly from their phone. No app, no account — just tap and record.
              </p>
            </motion.div>
          </div>

          {/* Step 2 - Text left, image right */}
          <div className="grid md:grid-cols-2 gap-8 md:gap-16 items-center mb-20 sm:mb-28">
            <motion.div
              className="order-2 md:order-1"
              initial={{ opacity: 0, x: -30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: 0.1 }}
            >
              <div className="w-10 h-10 rounded-full bg-[#C9A36A] flex items-center justify-center mb-4">
                <span className="text-white font-bold">2</span>
              </div>
              <h3 className="text-2xl sm:text-3xl font-bold text-[#0B0B0B] dark:text-[#F7F3ED] mb-3">
                We handle the rest
              </h3>
              <p className="text-[#0B0B0B]/70 dark:text-[#F7F3ED]/70 text-lg leading-relaxed">
                Once your deadline passes, we compile everything into a professional video montage. Add captions, music, and smooth transitions with Pro Edit.
              </p>
            </motion.div>
            <motion.div
              className="order-1 md:order-2 relative rounded-2xl overflow-hidden aspect-[4/3] bg-[#0B0B0B] flex items-center justify-center"
              initial={{ opacity: 0, x: 30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
            >
              <div className="text-center px-8">
                <Sparkles className="w-12 h-12 text-[#C9A36A] mx-auto mb-4" />
                <p className="text-white text-xl font-semibold mb-2">Professional Compilation</p>
                <p className="text-white/60 text-sm">Captions, music & smooth transitions</p>
              </div>
            </motion.div>
          </div>

          {/* Step 3 - Image left, text right */}
          <div className="grid md:grid-cols-2 gap-8 md:gap-16 items-center">
            <motion.div
              className="relative rounded-2xl overflow-hidden aspect-[4/3]"
              initial={{ opacity: 0, x: -30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
            >
              <img
                src="/images/product-card.png"
                alt="Premium video card keepsake"
                className="w-full h-full object-cover"
              />
            </motion.div>
            <motion.div
              initial={{ opacity: 0, x: 30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: 0.1 }}
            >
              <div className="w-10 h-10 rounded-full bg-[#C9A36A] flex items-center justify-center mb-4">
                <span className="text-white font-bold">3</span>
              </div>
              <h3 className="text-2xl sm:text-3xl font-bold text-[#0B0B0B] dark:text-[#F7F3ED] mb-3">
                A gift they'll keep forever
              </h3>
              <p className="text-[#0B0B0B]/70 dark:text-[#F7F3ED]/70 text-lg leading-relaxed">
                Get a digital video to share instantly, or upgrade to a premium keepsake card with an embedded screen. A physical gift they can hold, not just another email.
              </p>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Mid-page CTA */}
      <section className="py-14 bg-[#F7F3ED] dark:bg-[#111]">
        <div className="max-w-2xl mx-auto text-center px-4">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#0B0B0B] dark:text-[#F7F3ED] mb-4">
            Takes 2 minutes to set up. Free to start.
          </h2>
          <Button
            onClick={handleStart}
            size="lg"
            className="bg-[#C9A36A] text-white text-base px-8 py-6 rounded-full font-semibold"
            data-testid="button-start-mid"
          >
            Create Your Gift
            <ArrowRight className="ml-2 w-5 h-5" />
          </Button>
        </div>
      </section>

      {/* Pricing - Clean cards */}
      <section className="py-20 sm:py-28 bg-white dark:bg-[#0B0B0B]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <motion.div
            className="text-center mb-14"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-3xl sm:text-4xl font-bold text-[#0B0B0B] dark:text-[#F7F3ED] mb-3">
              Choose your package
            </h2>
            <p className="text-[#0B0B0B]/60 dark:text-[#F7F3ED]/60">
              Start free. Only pay when you're ready.
            </p>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-6">
            {/* Standard */}
            <motion.div
              className="bg-[#F7F3ED] dark:bg-[#1a1a1a] rounded-2xl p-6 flex flex-col"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
            >
              <div className="mb-5">
                <h3 className="text-lg font-bold text-[#0B0B0B] dark:text-[#F7F3ED]">Standard</h3>
                <p className="text-sm text-[#0B0B0B]/50 dark:text-[#F7F3ED]/50">Digital montage</p>
              </div>
              <div className="mb-6">
                <span className="text-4xl font-bold text-[#0B0B0B] dark:text-[#F7F3ED]">$20</span>
              </div>
              <ul className="space-y-3 mb-8 flex-1">
                {["Vertical video montage", "Unlimited contributors", "Digital download", "Basic transitions"].map((item, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-[#0B0B0B]/80 dark:text-[#F7F3ED]/80">
                    <Check className="w-4 h-4 text-[#C9A36A] flex-shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <Button
                onClick={handleStart}
                variant="outline"
                className="w-full rounded-full border-[#0B0B0B] dark:border-[#F7F3ED] text-[#0B0B0B] dark:text-[#F7F3ED]"
                data-testid="button-pricing-standard"
              >
                Start Free
              </Button>
            </motion.div>

            {/* Pro Edit */}
            <motion.div
              className="bg-[#F7F3ED] dark:bg-[#1a1a1a] rounded-2xl p-6 border-2 border-[#C9A36A] relative flex flex-col"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
            >
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-[#C9A36A] text-white text-xs font-bold px-3 py-1 rounded-full">
                POPULAR
              </div>
              <div className="mb-5">
                <h3 className="text-lg font-bold text-[#0B0B0B] dark:text-[#F7F3ED]">Pro Edit</h3>
                <p className="text-sm text-[#0B0B0B]/50 dark:text-[#F7F3ED]/50">Professional polish</p>
              </div>
              <div className="mb-6">
                <span className="text-4xl font-bold text-[#0B0B0B] dark:text-[#F7F3ED]">$35</span>
              </div>
              <ul className="space-y-3 mb-8 flex-1">
                {["Everything in Standard", "Professional captions", "Background music", "Smooth transitions", "Color correction"].map((item, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-[#0B0B0B]/80 dark:text-[#F7F3ED]/80">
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

            {/* Video Card */}
            <motion.div
              className="bg-[#0B0B0B] dark:bg-[#F7F3ED] rounded-2xl p-6 flex flex-col"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.2 }}
            >
              <div className="mb-5">
                <h3 className="text-lg font-bold text-[#F7F3ED] dark:text-[#0B0B0B]">Video Card</h3>
                <p className="text-sm text-[#F7F3ED]/50 dark:text-[#0B0B0B]/50">Premium keepsake</p>
              </div>
              <div className="mb-6">
                <span className="text-4xl font-bold text-[#F7F3ED] dark:text-[#0B0B0B]">$100</span>
              </div>
              <ul className="space-y-3 mb-8 flex-1">
                {["Physical video card", "1080p embedded screen", "Includes Pro Edit", "Beautiful linen finish", "Ships to your door"].map((item, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-[#F7F3ED]/80 dark:text-[#0B0B0B]/80">
                    <Check className="w-4 h-4 text-[#C9A36A] flex-shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <Button
                onClick={handleStart}
                variant="outline"
                className="w-full rounded-full border-[#F7F3ED] dark:border-[#0B0B0B] text-[#F7F3ED] dark:text-[#0B0B0B]"
                data-testid="button-pricing-card"
              >
                Start Free
              </Button>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="py-20 sm:py-28 bg-[#F7F3ED] dark:bg-[#111]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <motion.div
            className="text-center mb-14"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-3xl sm:text-4xl font-bold text-[#0B0B0B] dark:text-[#F7F3ED] mb-3">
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
                className="bg-white dark:bg-[#1a1a1a] rounded-xl p-5"
                initial={{ opacity: 0, y: 15 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.05 }}
                data-testid={`testimonial-${i}`}
              >
                <div className="flex gap-0.5 mb-3">
                  {[1,2,3,4,5].map(j => (
                    <Star key={j} className="w-3.5 h-3.5 text-[#C9A36A] fill-[#C9A36A]" />
                  ))}
                </div>
                <p className="text-sm text-[#0B0B0B] dark:text-[#F7F3ED] mb-4 leading-relaxed">
                  "{item.quote}"
                </p>
                <div>
                  <p className="text-sm font-semibold text-[#0B0B0B] dark:text-[#F7F3ED]">{item.author}</p>
                  <p className="text-xs text-[#C9A36A]">{item.occasion}</p>
                </div>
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
            <h2 className="text-3xl sm:text-4xl font-bold text-[#0B0B0B] dark:text-[#F7F3ED]">
              FAQs
            </h2>
          </motion.div>

          <div className="space-y-2">
            {faqs.map((item, i) => (
              <div
                key={i}
                className="border-b border-[#0B0B0B]/10 dark:border-[#F7F3ED]/10"
              >
                <button
                  onClick={() => setExpandedFaq(expandedFaq === i ? null : i)}
                  className="w-full flex items-center justify-between py-5 text-left"
                  data-testid={`faq-toggle-${i}`}
                >
                  <span className="font-medium text-[#0B0B0B] dark:text-[#F7F3ED] pr-4">{item.q}</span>
                  {expandedFaq === i ? (
                    <ChevronUp className="w-5 h-5 text-[#0B0B0B]/40 dark:text-[#F7F3ED]/40 flex-shrink-0" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-[#0B0B0B]/40 dark:text-[#F7F3ED]/40 flex-shrink-0" />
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
                      <p className="pb-5 text-sm text-[#0B0B0B]/70 dark:text-[#F7F3ED]/70 leading-relaxed">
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

      {/* Final CTA - Full bleed */}
      <section className="relative py-28 sm:py-36 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-[#C9A36A] to-[#a88a54]" />
        <div className="relative z-10 max-w-3xl mx-auto text-center px-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-white mb-5 leading-tight">
              Imagine their face when they{" "}
              <span className="italic">see it</span>
            </h2>
            <p className="text-white/80 text-lg mb-8 max-w-xl mx-auto">
              All their favorite people, all in one place, all for them. Create something they'll treasure forever.
            </p>
            <Button
              onClick={handleStart}
              size="lg"
              className="bg-white text-[#0B0B0B] text-base px-10 py-6 rounded-full font-semibold shadow-xl"
              data-testid="button-final-cta"
            >
              Create Your Gift — Free
              <ArrowRight className="ml-2 w-5 h-5" />
            </Button>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-10 bg-[#0B0B0B] dark:bg-[#F7F3ED]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row justify-between items-center gap-6">
            <span className="font-semibold text-[#F7F3ED] dark:text-[#0B0B0B]" data-testid="text-footer-logo">103Legacy</span>
            <div className="flex items-center gap-6 text-sm text-[#F7F3ED]/60 dark:text-[#0B0B0B]/60">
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
