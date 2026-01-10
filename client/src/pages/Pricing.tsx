import { Link } from "wouter";
import { ArrowRight, Check, Star, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";

export default function Pricing() {
  return (
    <div className="flex flex-col min-h-screen bg-background">
      <header className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-md border-b border-border/50">
        <div className="container-width flex items-center justify-between h-16">
          <Link href="/">
            <span className="text-xl font-semibold tracking-tight">103Legacy</span>
          </Link>
          
          <nav className="hidden md:flex items-center gap-8">
            <Link href="/how-it-works" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
              How It Works
            </Link>
            <Link href="/pricing" className="text-sm font-medium text-foreground">
              Pricing
            </Link>
            <Link href="/faq" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
              FAQ
            </Link>
            <Link href="/contact" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
              Contact
            </Link>
          </nav>

          <Link href="/create">
            <Button className="btn-primary-solid">Buy Now</Button>
          </Link>
        </div>
      </header>

      <main className="flex-1 pt-24 pb-20">
        <section className="container-width">
          <motion.div 
            className="text-center max-w-2xl mx-auto mb-16"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <h1 className="text-4xl sm:text-5xl font-bold mb-6">Simple Pricing</h1>
            <p className="text-lg text-muted-foreground">
              One product, no hidden fees. Choose optional add-ons if you need them.
            </p>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-6 max-w-5xl mx-auto">
            <motion.div
              className="bg-card rounded-xl border border-border p-8"
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
            >
              <div className="mb-6">
                <h2 className="text-2xl font-bold mb-2">Standard</h2>
                <p className="text-muted-foreground text-sm">Simple vertical montage compilation.</p>
              </div>
              
              <div className="mb-6">
                <span className="text-4xl font-bold">$20</span>
                <span className="text-muted-foreground ml-2">one-time</span>
              </div>

              <ul className="space-y-3 mb-8">
                {[
                  "Vertical montage compilation",
                  "One invite link for all contributors",
                  "Digital download ready to share",
                  "Support via text & email"
                ].map((item, i) => (
                  <li key={i} className="flex items-start gap-3 text-sm">
                    <div className="w-5 h-5 rounded-full gold-bg flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Check className="w-3 h-3 text-white" />
                    </div>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <Link href="/create">
                <Button className="w-full btn-primary-solid h-12">
                  Get Started
                  <ArrowRight className="ml-2 w-4 h-4" />
                </Button>
              </Link>
            </motion.div>

            <motion.div
              className="bg-card rounded-xl border-2 border-foreground p-8 relative"
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
            >
              <div className="absolute -top-3 left-6 px-3 py-1 bg-foreground text-background text-xs font-semibold rounded-full">
                Most Popular
              </div>
              
              <div className="mb-6">
                <h2 className="text-2xl font-bold mb-2">Pro Edit</h2>
                <p className="text-muted-foreground text-sm">Professional polish with captions & music.</p>
              </div>
              
              <div className="mb-6">
                <span className="text-4xl font-bold">$35</span>
                <span className="text-muted-foreground ml-2">one-time</span>
              </div>

              <ul className="space-y-3 mb-8">
                {[
                  "Everything in Standard",
                  "Professional captions added",
                  "Background music selection",
                  "Pacing and polish editing",
                  "Priority support"
                ].map((item, i) => (
                  <li key={i} className="flex items-start gap-3 text-sm">
                    <div className="w-5 h-5 rounded-full gold-bg flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Check className="w-3 h-3 text-white" />
                    </div>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <Link href="/create">
                <Button className="w-full btn-primary-solid h-12">
                  Get Started
                  <ArrowRight className="ml-2 w-4 h-4" />
                </Button>
              </Link>
            </motion.div>

            <motion.div
              className="bg-card rounded-xl border border-border p-8"
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
            >
              <div className="mb-6">
                <h2 className="text-2xl font-bold mb-2">Physical Video Card</h2>
                <p className="text-muted-foreground text-sm">The ultimate keepsake gift.</p>
              </div>
              
              <div className="mb-6">
                <span className="text-4xl font-bold">$100</span>
                <span className="text-muted-foreground ml-2">one-time</span>
              </div>

              <ul className="space-y-3 mb-8">
                {[
                  "Everything in Pro Edit",
                  "Premium linen video card",
                  "1080p embedded screen",
                  "Simple navigation buttons",
                  "Free shipping included"
                ].map((item, i) => (
                  <li key={i} className="flex items-start gap-3 text-sm">
                    <div className="w-5 h-5 rounded-full gold-bg flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Check className="w-3 h-3 text-white" />
                    </div>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <Link href="/create">
                <Button className="w-full btn-primary-solid h-12">
                  Get Started
                  <ArrowRight className="ml-2 w-4 h-4" />
                </Button>
              </Link>
            </motion.div>
          </div>

          <motion.div
            className="max-w-4xl mx-auto mt-12"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h3 className="text-xl font-semibold mb-6 text-center">Optional Add-ons</h3>
            <div className="grid sm:grid-cols-2 gap-4 max-w-lg mx-auto">
              {[
                { name: "Express Turnaround", desc: "Faster finalization", price: "+$25" },
                { name: "Extra Storage", desc: "More space for longer videos", price: "+$15" }
              ].map((addon, i) => (
                <div key={i} className="bg-muted/30 rounded-lg p-4 text-center">
                  <p className="font-semibold mb-1">{addon.name}</p>
                  <p className="text-sm text-muted-foreground mb-2">{addon.desc}</p>
                  <p className="font-semibold gold-accent">{addon.price}</p>
                </div>
              ))}
            </div>
          </motion.div>

          <motion.div
            className="max-w-2xl mx-auto mt-16 text-center bg-muted/30 rounded-xl p-8"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <Star className="w-8 h-8 gold-accent mx-auto mb-4 fill-current" />
            <p className="text-lg font-medium mb-2">Our Promise</p>
            <p className="text-muted-foreground">
              "If you get stuck, text us — we'll make sure this becomes the best gift you've ever given."
            </p>
          </motion.div>
        </section>
      </main>

      <footer className="py-8 bg-background border-t border-border">
        <div className="container-width flex flex-col sm:flex-row justify-between items-center gap-4 text-sm text-muted-foreground">
          <p>&copy; {new Date().getFullYear()} 103Legacy</p>
          <div className="flex items-center gap-6">
            <Link href="/privacy" className="hover:text-foreground transition-colors">Privacy</Link>
            <Link href="/terms" className="hover:text-foreground transition-colors">Terms</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
