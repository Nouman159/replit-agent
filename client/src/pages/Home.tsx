import { useState, useRef, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { 
  Video, Gift, Users, Star, 
  Heart, Check, ChevronDown, ChevronUp
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/hooks/use-auth";
import CustomerReactionsSection from "@/components/CustomerReactionsSection";

const testimonials = [
  {
    quote: "My mom couldn't stop crying. 24 of her closest friends and family all recorded messages. Pure magic.",
    author: "Sarah M.",
    occasion: "Mom's 60th Birthday",
    avatar: "S"
  },
  {
    quote: "Zero editing skills needed. I just shared one link and everything was handled beautifully.",
    author: "Michael T.",
    occasion: "Dad's Retirement",
    avatar: "M"
  },
  {
    quote: "The video card feels like a real keepsake. Grandma watches it every single day.",
    author: "Jennifer K.",
    occasion: "Grandma's 80th",
    avatar: "J"
  },
];

const features = [
  { 
    title: "One link for everyone", 
    desc: "Share a single link. Friends record from their phones — no app needed." 
  },
  { 
    title: "We handle the editing", 
    desc: "All videos combined into a beautiful montage with music and captions." 
  },
  { 
    title: "Premium keepsake card", 
    desc: "A beautiful card with embedded screen. A gift they can hold forever." 
  },
];

const faqs = [
  {
    q: "Do contributors need to download an app?",
    a: "No. Contributors just tap the link and record directly from their browser. No app, no account required."
  },
  {
    q: "How many people can contribute?",
    a: "As many as you want! Most projects have 15–30 contributors, but we've handled 50+ videos."
  },
  {
    q: "How fast will I receive the card?",
    a: "We compile within 24–48 hours after your deadline and ship immediately. Most arrive within 5–7 days."
  },
  {
    q: "Can I preview before it ships?",
    a: "Yes! You'll receive a digital preview to approve before we ship."
  },
];

const howItWorks = [
  {
    step: "1",
    icon: Gift,
    title: "Create your project",
    desc: "Tell us about the recipient and set a deadline."
  },
  {
    step: "2",
    icon: Users,
    title: "Invite contributors",
    desc: "Share one link. Everyone records from their phone."
  },
  {
    step: "3",
    icon: Heart,
    title: "Receive your gift",
    desc: "We compile everything and ship your keepsake card."
  },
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
    <div className="flex flex-col min-h-screen bg-stone-50">
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-stone-50/90 backdrop-blur-sm">
        <div className="max-w-4xl mx-auto px-6 flex items-center justify-between h-16">
          <span className="text-lg font-medium text-stone-800" data-testid="logo-header">
            103Legacy
          </span>
          <div className="flex items-center gap-4">
            <button 
              className="text-sm text-stone-500 hover:text-stone-800 transition-colors"
              onClick={() => setLocation("/login")}
              data-testid="button-login-header"
            >
              Log in
            </button>
            <Link href="/create">
              <Button 
                className="btn-primary text-sm h-10 px-5"
                data-testid="button-start-header"
              >
                Get Started
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="pt-32 pb-20 md:pt-40 md:pb-28">
        <div className="max-w-3xl mx-auto px-6 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-medium text-stone-800 leading-tight tracking-tight mb-6">
              A group gift they'll treasure forever
            </h1>
            
            <p className="text-lg md:text-xl text-stone-500 mb-10 max-w-xl mx-auto leading-relaxed">
              Collect video messages from friends and family. 
              We create a beautiful keepsake they can hold.
            </p>
            
            <Link href="/create">
              <Button 
                className="btn-primary h-14 px-10 text-base"
                data-testid="button-get-started-hero"
              >
                Create Your Gift
              </Button>
            </Link>
            
            <p className="mt-4 text-sm text-stone-400">
              Free to start. Pay when it's ready.
            </p>
          </motion.div>
        </div>
      </section>

      {/* Customer Reactions */}
      <CustomerReactionsSection />

      {/* How It Works */}
      <section className="py-24 bg-white">
        <div className="max-w-4xl mx-auto px-6">
          <motion.div 
            className="text-center mb-16"
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
          >
            <h2 className="text-3xl md:text-4xl font-medium text-stone-800 mb-4">
              How it works
            </h2>
            <p className="text-stone-500 max-w-md mx-auto">
              Create a meaningful gift in just a few minutes.
            </p>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-12 md:gap-8">
            {howItWorks.map((item, i) => (
              <motion.div
                key={i}
                className="text-center"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
              >
                <div className="w-12 h-12 mx-auto mb-5 rounded-full bg-stone-100 flex items-center justify-center">
                  <span className="text-lg font-medium text-stone-600">{item.step}</span>
                </div>
                <h3 className="text-lg font-medium text-stone-800 mb-2">{item.title}</h3>
                <p className="text-stone-500 text-sm leading-relaxed">{item.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-24 bg-stone-50">
        <div className="max-w-4xl mx-auto px-6">
          <motion.div 
            className="text-center mb-16"
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
          >
            <h2 className="text-3xl md:text-4xl font-medium text-stone-800 mb-4">
              Everything you need
            </h2>
            <p className="text-stone-500 max-w-md mx-auto">
              We handle the hard parts so you can focus on the people.
            </p>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-8">
            {features.map((item, i) => (
              <motion.div
                key={i}
                className="bg-white rounded-2xl p-8 border border-stone-100"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.08 }}
              >
                <h3 className="font-medium text-stone-800 mb-3">{item.title}</h3>
                <p className="text-sm text-stone-500 leading-relaxed">{item.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="py-24 bg-white">
        <div className="max-w-4xl mx-auto px-6">
          <motion.div 
            className="text-center mb-16"
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
          >
            <h2 className="text-3xl md:text-4xl font-medium text-stone-800 mb-4">
              Loved by families everywhere
            </h2>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-6">
            {testimonials.map((item, i) => (
              <motion.div
                key={i}
                className="bg-stone-50 rounded-2xl p-6"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                data-testid={`testimonial-${i}`}
              >
                <div className="flex gap-0.5 mb-4">
                  {[1,2,3,4,5].map(j => (
                    <Star key={j} className="w-4 h-4 text-amber-400 fill-amber-400" />
                  ))}
                </div>
                <p className="text-stone-600 mb-6 text-sm leading-relaxed">
                  "{item.quote}"
                </p>
                <div>
                  <p className="font-medium text-sm text-stone-800">{item.author}</p>
                  <p className="text-xs text-stone-400">{item.occasion}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section ref={pricingRef} className="py-24 bg-stone-50">
        <div className="max-w-4xl mx-auto px-6">
          <motion.div 
            className="text-center mb-16"
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
          >
            <h2 className="text-3xl md:text-4xl font-medium text-stone-800 mb-4">
              Simple pricing
            </h2>
            <p className="text-stone-500 max-w-md mx-auto">
              Start free. Pay only when you're happy with the result.
            </p>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-6 max-w-4xl mx-auto">
            {/* Standard */}
            <motion.div
              className="bg-white rounded-2xl p-6 border border-stone-100"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
            >
              <h3 className="font-medium text-stone-800 mb-1">Standard</h3>
              <p className="text-stone-400 text-xs mb-4">Digital montage</p>
              <div className="mb-6">
                <span className="text-3xl font-medium text-stone-800">$20</span>
              </div>
              <ul className="space-y-3 mb-6">
                {["Vertical video montage", "Unlimited contributors", "Digital download"].map((item, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-stone-600">
                    <Check className="w-4 h-4 text-stone-400 flex-shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <Link href="/create" className="block">
                <Button variant="outline" className="w-full h-11 rounded-full text-sm">
                  Get Started
                </Button>
              </Link>
            </motion.div>

            {/* Pro Edit */}
            <motion.div
              className="bg-stone-800 rounded-2xl p-6 text-white"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
            >
              <h3 className="font-medium mb-1">Pro Edit</h3>
              <p className="text-stone-400 text-xs mb-4">Professional polish</p>
              <div className="mb-6">
                <span className="text-3xl font-medium">$35</span>
              </div>
              <ul className="space-y-3 mb-6">
                {["Everything in Standard", "Background music", "Professional captions", "Priority support"].map((item, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-stone-300">
                    <Check className="w-4 h-4 text-stone-500 flex-shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <Link href="/create" className="block">
                <Button className="w-full h-11 rounded-full text-sm bg-white text-stone-800 hover:bg-stone-100">
                  Get Started
                </Button>
              </Link>
            </motion.div>

            {/* Keepsake Card */}
            <motion.div
              className="bg-white rounded-2xl p-6 border border-stone-100"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.2 }}
            >
              <h3 className="font-medium text-stone-800 mb-1">Keepsake Card</h3>
              <p className="text-stone-400 text-xs mb-4">Physical video card</p>
              <div className="mb-6">
                <span className="text-3xl font-medium text-stone-800">$100</span>
              </div>
              <ul className="space-y-3 mb-6">
                {["Everything in Pro Edit", "Premium linen card", "Built-in HD screen", "Ships to your door"].map((item, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-stone-600">
                    <Check className="w-4 h-4 text-stone-400 flex-shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <Link href="/create" className="block">
                <Button variant="outline" className="w-full h-11 rounded-full text-sm">
                  Get Started
                </Button>
              </Link>
            </motion.div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-24 bg-white">
        <div className="max-w-2xl mx-auto px-6">
          <motion.div 
            className="text-center mb-12"
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
          >
            <h2 className="text-3xl font-medium text-stone-800">
              Questions
            </h2>
          </motion.div>

          <div className="space-y-2">
            {faqs.map((faq, i) => (
              <motion.div
                key={i}
                className="border-b border-stone-100 last:border-0"
                initial={{ opacity: 0 }}
                whileInView={{ opacity: 1 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.05 }}
              >
                <button
                  onClick={() => setExpandedFaq(expandedFaq === i ? null : i)}
                  className="w-full py-5 flex items-center justify-between text-left"
                  data-testid={`faq-${i}`}
                >
                  <span className="font-medium text-stone-800 pr-4">{faq.q}</span>
                  {expandedFaq === i ? (
                    <ChevronUp className="w-5 h-5 text-stone-400 flex-shrink-0" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-stone-400 flex-shrink-0" />
                  )}
                </button>
                <AnimatePresence>
                  {expandedFaq === i && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <p className="pb-5 text-stone-500 text-sm leading-relaxed">
                        {faq.a}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-24 bg-stone-50">
        <div className="max-w-2xl mx-auto px-6 text-center">
          <h2 className="text-3xl md:text-4xl font-medium text-stone-800 mb-4">
            Ready to create something special?
          </h2>
          <p className="text-stone-500 mb-8 max-w-md mx-auto">
            Start collecting video messages today. It only takes a minute.
          </p>
          <Link href="/create">
            <Button className="btn-primary h-14 px-10 text-base">
              Create Your Gift
            </Button>
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 bg-white border-t border-stone-100">
        <div className="max-w-4xl mx-auto px-6">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <span className="text-stone-400 text-sm">
              103Legacy
            </span>
            <div className="flex items-center gap-6 text-sm text-stone-400">
              <a href="mailto:support@103legacy.com" className="hover:text-stone-600 transition-colors">
                support@103legacy.com
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
