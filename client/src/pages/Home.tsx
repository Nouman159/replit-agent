import { Link } from "wouter";
import { 
  ArrowRight, Video, Gift, Users, Star, Play, 
  Heart, Check, Mail, Phone, MessageCircle,
  ChevronRight, Clock, Shield, Sparkles
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";

export default function Home() {
  const fadeIn = {
    initial: { opacity: 0, y: 20 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.5 }
  };

  return (
    <div className="flex flex-col min-h-screen bg-background">
      <header className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-md border-b border-border/50">
        <div className="container-width flex items-center justify-between h-16">
          <Link href="/">
            <span className="text-xl font-semibold tracking-tight" data-testid="logo-header">103Legacy</span>
          </Link>
          
          <nav className="hidden md:flex items-center gap-8">
            <Link href="/how-it-works" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
              How It Works
            </Link>
            <Link href="/pricing" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
              Pricing
            </Link>
            <Link href="/faq" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
              FAQ
            </Link>
            <Link href="/contact" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
              Contact
            </Link>
          </nav>

          <div className="flex items-center gap-3">
            <Link href="/create">
              <Button className="btn-primary-solid" data-testid="button-buy-header">
                Buy Now
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <section className="relative pt-28 pb-20 lg:pt-36 lg:pb-28 hero-gradient overflow-hidden">
        <div className="container-width">
          <div className="max-w-3xl mx-auto text-center">
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight mb-6 leading-[1.1]">
                Show someone they are loved on their birthday.
              </h1>
              <p className="text-lg sm:text-xl text-muted-foreground mb-10 max-w-2xl mx-auto leading-relaxed">
                Send one link. Everyone records from their phone. We compile it into a vertical montage and deliver a video they'll keep forever.
              </p>
              
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Link href="/create">
                  <Button size="lg" className="btn-primary-solid h-14 px-10 text-base" data-testid="button-buy-hero">
                    Buy Now
                    <ArrowRight className="ml-2 w-4 h-4" />
                  </Button>
                </Link>
                <Link href="/how-it-works">
                  <Button variant="outline" size="lg" className="h-14 px-10 text-base" data-testid="button-how-it-works">
                    How It Works
                  </Button>
                </Link>
              </div>
            </motion.div>
          </div>

          <motion.div 
            className="mt-16 max-w-4xl mx-auto"
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
          >
            <div className="relative rounded-xl overflow-hidden shadow-2xl bg-white dark:bg-zinc-900 p-4">
              <img 
                src="https://images.unsplash.com/photo-1516575334481-f85287c2c82d?w=1200&h=600&fit=crop" 
                alt="Premium linen video card with screen" 
                className="w-full aspect-[2/1] object-cover rounded-lg"
              />
              <div className="absolute bottom-8 left-8 right-8 flex items-center justify-between">
                <div className="bg-white/95 dark:bg-zinc-900/95 backdrop-blur-sm rounded-lg px-5 py-3 shadow-lg">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full gold-bg flex items-center justify-center">
                      <Play className="w-4 h-4 text-white fill-white" />
                    </div>
                    <div>
                      <p className="font-semibold text-sm">Video Ready</p>
                      <p className="text-xs text-muted-foreground">24 contributors</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      <section className="py-12 bg-background border-b border-border/50">
        <div className="container-width">
          <div className="flex flex-wrap justify-center gap-8 text-sm text-muted-foreground">
            <div className="flex items-center gap-2">
              <Star className="w-4 h-4 gold-accent fill-current" />
              <span>5-star rating</span>
            </div>
            <div className="flex items-center gap-2">
              <Gift className="w-4 h-4 gold-accent" />
              <span>53+ cards delivered</span>
            </div>
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 gold-accent" />
              <span>24 avg contributors</span>
            </div>
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 gold-accent" />
              <span>Ships in ~2 days</span>
            </div>
          </div>
        </div>
      </section>

      <section id="how-it-works" className="py-20 bg-background">
        <div className="container-width">
          <motion.div 
            className="text-center mb-16"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-3xl sm:text-4xl font-bold mb-4">How It Works</h2>
            <p className="text-muted-foreground max-w-xl mx-auto">
              Creating a video gift takes minutes, not hours. No editing skills required.
            </p>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-12 max-w-4xl mx-auto">
            {[
              { 
                step: "1", 
                title: "Buy & Create", 
                desc: "Purchase your card and set up your project with the recipient's name and occasion." 
              },
              { 
                step: "2", 
                title: "Share the Link", 
                desc: "Send one invite link to friends and family. They record or upload videos from their phones — no app needed." 
              },
              { 
                step: "3", 
                title: "We Deliver", 
                desc: "We compile your vertical montage and deliver the premium keepsake video card." 
              }
            ].map((item, i) => (
              <motion.div
                key={i}
                className="text-center"
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.15 }}
              >
                <div className="w-14 h-14 mx-auto mb-6 rounded-full border-2 border-foreground flex items-center justify-center">
                  <span className="text-xl font-semibold">{item.step}</span>
                </div>
                <h3 className="text-lg font-semibold mb-3">{item.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{item.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-20 bg-muted/30">
        <div className="container-width">
          <motion.div 
            className="text-center mb-16"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-3xl sm:text-4xl font-bold mb-4">What's Included</h2>
            <p className="text-muted-foreground max-w-xl mx-auto">
              Everything you need for the perfect video gift.
            </p>
          </motion.div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 max-w-5xl mx-auto">
            {[
              { title: "Premium Linen Card", desc: "Beautiful 1080p screen with simple navigation buttons" },
              { title: "One Invite Link", desc: "Share one link — no app required for contributors" },
              { title: "Vertical Montage", desc: "Phone-native format, perfect for modern viewing" },
              { title: "Pro Editing Option", desc: "Add captions, music, and professional polish" },
              { title: "Fast Turnaround", desc: "Ships about 2 days after the last video" },
              { title: "Human Support", desc: "Real help via text and email when you need it" }
            ].map((item, i) => (
              <motion.div
                key={i}
                className="flex items-start gap-4 p-5 bg-background rounded-lg border border-border/50"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.08 }}
              >
                <div className="w-6 h-6 rounded-full gold-bg flex items-center justify-center flex-shrink-0 mt-0.5">
                  <Check className="w-3.5 h-3.5 text-white" />
                </div>
                <div>
                  <h3 className="font-semibold mb-1">{item.title}</h3>
                  <p className="text-sm text-muted-foreground">{item.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-20 bg-background">
        <div className="container-width">
          <motion.div 
            className="text-center mb-16"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-3xl sm:text-4xl font-bold mb-4">Perfect For...</h2>
            <p className="text-muted-foreground max-w-xl mx-auto">
              Create unforgettable memories for any milestone.
            </p>
          </motion.div>

          <div className="flex flex-wrap justify-center gap-3 max-w-3xl mx-auto">
            {[
              "Moms & Dads",
              "Grandparents",
              "Milestone Birthdays",
              "Retirements",
              "Anniversaries",
              "Weddings",
              "Corporate Events"
            ].map((item, i) => (
              <motion.span
                key={i}
                className="px-5 py-2.5 bg-muted rounded-full text-sm font-medium"
                initial={{ opacity: 0, scale: 0.9 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.05 }}
              >
                {item}
              </motion.span>
            ))}
          </div>
        </div>
      </section>

      <section id="reviews" className="py-20 bg-muted/30">
        <div className="container-width">
          <motion.div 
            className="text-center mb-16"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-3xl sm:text-4xl font-bold mb-4">What Customers Say</h2>
            <div className="flex items-center justify-center gap-1 mb-2">
              {[1,2,3,4,5].map(i => (
                <Star key={i} className="w-5 h-5 gold-accent fill-current" />
              ))}
            </div>
            <p className="text-muted-foreground">5-star rating</p>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-6 max-w-5xl mx-auto">
            {[
              { quote: "I wanted to create a birthday compilation video for my mom, but have zero editing skills and didn't even know where to begin.", author: "Customer" },
              { quote: "I'm really bad with tech, but this was easy to use.", author: "Customer" },
              { quote: "It was the best gift ever. She cried in the best way.", author: "Customer" }
            ].map((item, i) => (
              <motion.div
                key={i}
                className="bg-background rounded-lg p-6 border border-border/50"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                data-testid={`review-${i}`}
              >
                <div className="flex gap-1 mb-4">
                  {[1,2,3,4,5].map(j => (
                    <Star key={j} className="w-4 h-4 gold-accent fill-current" />
                  ))}
                </div>
                <p className="text-foreground mb-4 leading-relaxed">"{item.quote}"</p>
                <p className="text-sm text-muted-foreground">— {item.author}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16 bg-background border-t border-border/50">
        <div className="container-width">
          <motion.div 
            className="text-center mb-12"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-2xl sm:text-3xl font-bold mb-4">Common Questions</h2>
          </motion.div>

          <div className="max-w-2xl mx-auto space-y-6">
            {[
              { q: "Do contributors need an app?", a: "No. They just tap the link and upload or record — no app required." },
              { q: "How long should each video be?", a: "Keep it short and heartfelt — about 15–60 seconds is perfect." },
              { q: "How many people can contribute?", a: "As many as you want! Most projects average ~24 contributors." },
              { q: "How fast can I get it?", a: "Set up instantly, and the card ships about 2 days after the last video is completed." },
              { q: "What video formats work?", a: "Best playback format is MP4. Some iPhone videos may need conversion." }
            ].map((item, i) => (
              <motion.div
                key={i}
                className="border-b border-border/50 pb-5"
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.05 }}
              >
                <h3 className="font-semibold mb-2">{item.q}</h3>
                <p className="text-sm text-muted-foreground">{item.a}</p>
              </motion.div>
            ))}
          </div>

          <div className="text-center mt-8">
            <Link href="/faq">
              <Button variant="outline" data-testid="button-see-all-faq">
                See All FAQs
                <ChevronRight className="ml-1 w-4 h-4" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <section className="py-12 bg-muted/50">
        <div className="container-width">
          <div className="flex flex-col sm:flex-row items-center justify-center gap-6 text-center sm:text-left">
            <div className="flex items-center gap-3">
              <Shield className="w-5 h-5 gold-accent" />
              <span className="text-sm">Your videos stay private</span>
            </div>
            <div className="hidden sm:block w-px h-5 bg-border" />
            <div className="flex items-center gap-3">
              <MessageCircle className="w-5 h-5 gold-accent" />
              <span className="text-sm">Real human support via text/email</span>
            </div>
            <div className="hidden sm:block w-px h-5 bg-border" />
            <div className="flex items-center gap-3">
              <Sparkles className="w-5 h-5 gold-accent" />
              <span className="text-sm">"Best gift ever" guarantee</span>
            </div>
          </div>
        </div>
      </section>

      <section className="py-20 bg-foreground text-background">
        <div className="container-width text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-3xl sm:text-4xl font-bold mb-4">
              Ready to create something special?
            </h2>
            <p className="text-background/70 mb-8 max-w-xl mx-auto">
              If you get stuck, text us — we'll make sure this becomes the best gift you've ever given.
            </p>
            <Link href="/create">
              <Button size="lg" className="bg-background text-foreground hover:bg-background/90 h-14 px-10 font-semibold" data-testid="button-buy-cta">
                Buy Now
                <ArrowRight className="ml-2 w-4 h-4" />
              </Button>
            </Link>
          </motion.div>
        </div>
      </section>

      <footer className="py-12 bg-background border-t border-border">
        <div className="container-width">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8 mb-8">
            <div>
              <span className="text-lg font-semibold">103Legacy</span>
              <p className="text-sm text-muted-foreground mt-2">
                We create videos that make people feel loved.
              </p>
            </div>
            <div>
              <h4 className="font-semibold mb-3">Product</h4>
              <div className="space-y-2 text-sm text-muted-foreground">
                <Link href="/how-it-works" className="block hover:text-foreground transition-colors">How It Works</Link>
                <Link href="/pricing" className="block hover:text-foreground transition-colors">Pricing</Link>
                <Link href="/faq" className="block hover:text-foreground transition-colors">FAQ</Link>
              </div>
            </div>
            <div>
              <h4 className="font-semibold mb-3">Company</h4>
              <div className="space-y-2 text-sm text-muted-foreground">
                <Link href="/about" className="block hover:text-foreground transition-colors">About</Link>
                <Link href="/contact" className="block hover:text-foreground transition-colors">Contact</Link>
              </div>
            </div>
            <div>
              <h4 className="font-semibold mb-3">Contact</h4>
              <div className="space-y-2 text-sm text-muted-foreground">
                <a href="mailto:support@103legacy.com" className="flex items-center gap-2 hover:text-foreground transition-colors">
                  <Mail className="w-4 h-4" />
                  support@103legacy.com
                </a>
              </div>
            </div>
          </div>
          
          <div className="flex flex-col sm:flex-row justify-between items-center gap-4 pt-8 border-t border-border/50 text-sm text-muted-foreground">
            <p>&copy; {new Date().getFullYear()} 103Legacy. All rights reserved.</p>
            <div className="flex items-center gap-6">
              <Link href="/privacy" className="hover:text-foreground transition-colors">Privacy</Link>
              <Link href="/terms" className="hover:text-foreground transition-colors">Terms</Link>
              <Link href="/refund" className="hover:text-foreground transition-colors">Refunds</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
