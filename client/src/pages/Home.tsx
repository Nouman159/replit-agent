import { Link } from "wouter";
import { 
  ArrowRight, Video, Gift, Users, Star, Sparkles, 
  Music, Type, Play, Cake, Heart, GraduationCap, 
  Briefcase, Baby, PartyPopper, Check, Infinity
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import logoUrl from "@assets/logo.png";

export default function Home() {
  const fadeIn = {
    initial: { opacity: 0, y: 20 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.5 }
  };

  const staggerContainer = {
    animate: {
      transition: {
        staggerChildren: 0.1
      }
    }
  };

  return (
    <div className="flex flex-col min-h-screen">
      <header className="fixed top-0 left-0 right-0 z-50 bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md border-b border-border/50">
        <div className="container-width flex items-center justify-between h-16">
          <Link href="/">
            <img src={logoUrl} alt="103Legacy" className="h-8" data-testid="logo-header" />
          </Link>
          
          <nav className="hidden md:flex items-center gap-8">
            <Link href="#occasions" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
              Occasions
            </Link>
            <Link href="#how-it-works" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
              How It Works
            </Link>
            <Link href="#reviews" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
              Reviews
            </Link>
          </nav>

          <div className="flex items-center gap-3">
            <Link href="/admin">
              <Button variant="ghost" size="sm" data-testid="button-login">
                Login
              </Button>
            </Link>
            <Link href="/create">
              <Button size="sm" className="bg-legacy-blue hover:bg-[hsl(193,85%,35%)]" data-testid="button-create-header">
                Create
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <section className="relative pt-32 pb-20 lg:pt-40 lg:pb-28 hero-gradient overflow-hidden">
        <div className="container-width">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <motion.div 
              className="relative order-2 lg:order-1"
              initial={{ opacity: 0, x: -30 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6 }}
            >
              <div className="relative rounded-2xl overflow-hidden shadow-2xl transform lg:-rotate-2 hover:rotate-0 transition-transform duration-500">
                <img 
                  src="https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=600&h=400&fit=crop" 
                  alt="Group of friends watching video together" 
                  className="w-full aspect-[4/3] object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                <div className="absolute bottom-0 left-0 right-0 p-6">
                  <div className="flex items-center gap-3 bg-white/95 dark:bg-zinc-800/95 rounded-xl p-4 shadow-lg backdrop-blur-sm">
                    <div className="w-12 h-12 rounded-full bg-legacy-green flex items-center justify-center">
                      <Play className="w-5 h-5 text-white fill-white" />
                    </div>
                    <div>
                      <p className="font-semibold text-sm">Video Montage Ready</p>
                      <p className="text-xs text-muted-foreground">12 loved ones contributed</p>
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="absolute -top-4 -right-4 bg-white dark:bg-zinc-800 rounded-xl p-3 shadow-lg border border-border hidden lg:block">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-yellow-100 flex items-center justify-center">
                    <Star className="w-4 h-4 text-yellow-500 fill-yellow-500" />
                  </div>
                  <div>
                    <p className="font-bold text-sm">4.9/5</p>
                    <p className="text-xs text-muted-foreground">237+ reviews</p>
                  </div>
                </div>
              </div>
            </motion.div>

            <motion.div 
              className="order-1 lg:order-2 text-center lg:text-left"
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
            >
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight mb-6 leading-[1.1]">
                Create video gifts{" "}
                <span className="text-legacy-blue">in minutes</span>
              </h1>
              <p className="text-lg text-muted-foreground mb-8 max-w-lg mx-auto lg:mx-0">
                The easiest way to collect heartfelt video messages from friends and family into one beautiful montage.
              </p>
              
              <div className="flex flex-col sm:flex-row gap-4 justify-center lg:justify-start">
                <Link href="/create">
                  <Button size="lg" className="btn-accent-gradient h-12 px-8 text-base rounded-full" data-testid="button-create-hero">
                    Create Your Gift
                    <ArrowRight className="ml-2 w-4 h-4" />
                  </Button>
                </Link>
                <Button variant="outline" size="lg" className="h-12 px-8 text-base rounded-full" data-testid="button-examples">
                  See Examples
                </Button>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      <section className="py-16 bg-white dark:bg-zinc-900 border-b border-border/50">
        <div className="container-width">
          <motion.div 
            className="text-center mb-10"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-2xl sm:text-3xl font-bold mb-3">
              Fun, personal video gifts in 1-click
            </h2>
            <p className="text-muted-foreground">
              100% hassle-free. No app to download.
            </p>
          </motion.div>

          <motion.div 
            className="flex flex-wrap justify-center gap-3"
            variants={staggerContainer}
            initial="initial"
            whileInView="animate"
            viewport={{ once: true }}
          >
            {[
              { icon: Sparkles, label: "Auto-Edited" },
              { icon: Music, label: "Music & Captions" },
              { icon: Infinity, label: "Unlimited Contributors" },
              { icon: Video, label: "HD Quality" }
            ].map((item, i) => (
              <motion.div 
                key={i}
                className="feature-pill"
                variants={fadeIn}
              >
                <item.icon className="w-4 h-4 text-legacy-blue" />
                <span>{item.label}</span>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      <section id="occasions" className="py-20 bg-muted/30">
        <div className="container-width">
          <motion.div 
            className="text-center mb-14"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-3xl sm:text-4xl font-bold mb-4">Perfect For...</h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Create unforgettable memories for any milestone or celebration
            </p>
          </motion.div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              { icon: Cake, title: "Milestones", desc: "Turn a big number into an unforgettable celebration with messages from every stage of their life.", color: "bg-pink-100 dark:bg-pink-900/30 text-pink-600 dark:text-pink-400" },
              { icon: Heart, title: "Parents & Grandparents", desc: "The gift they'll cherish most: heartfelt words from the people they love most.", color: "bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400" },
              { icon: Users, title: "Besties & Siblings", desc: "Bring the whole crew together to celebrate the stories, laughs, and love that define your bond.", color: "bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400" },
              { icon: PartyPopper, title: "Partner", desc: "Say more than flowers or jewelry ever could - a memory they can replay forever.", color: "bg-orange-100 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400" },
              { icon: GraduationCap, title: "Young Adults", desc: "Make their 21st or 30th unforgettable with inside jokes, stories, and heartfelt wishes.", color: "bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400" },
              { icon: Briefcase, title: "Corporate", desc: "Celebrate your team with a thoughtful, professional gift that goes beyond the generic card.", color: "bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400" }
            ].map((item, i) => (
              <motion.div
                key={i}
                className="bg-white dark:bg-zinc-800 rounded-xl p-6 border border-border shadow-sm hover-elevate"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                data-testid={`card-occasion-${i}`}
              >
                <div className={`w-12 h-12 rounded-xl ${item.color} flex items-center justify-center mb-4`}>
                  <item.icon className="w-6 h-6" />
                </div>
                <h3 className="font-semibold text-lg mb-2">{item.title}</h3>
                <p className="text-sm text-muted-foreground">{item.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section id="how-it-works" className="py-20 bg-white dark:bg-zinc-900">
        <div className="container-width">
          <motion.div 
            className="text-center mb-14"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-3xl sm:text-4xl font-bold mb-4">How It's Created</h2>
            <p className="text-muted-foreground">Simple. Beautiful. Effortless.</p>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-8 relative">
            <div className="hidden md:block absolute top-24 left-[20%] right-[20%] h-0.5 bg-gradient-to-r from-legacy-blue via-legacy-green to-legacy-blue opacity-30" />

            {[
              { step: "1", icon: Users, title: "You Invite Your People", desc: "Share a simple link that makes it easy for anyone to participate - no app or login required." },
              { step: "2", icon: Video, title: "We Collect & Edit", desc: "Contributors record videos easily. We compile them with music, captions, and professional editing." },
              { step: "3", icon: Gift, title: "You Gift the Moment", desc: "Download your beautiful video montage instantly and share the love!" }
            ].map((item, i) => (
              <motion.div
                key={i}
                className="relative text-center"
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.15 }}
              >
                <div className="relative z-10 bg-white dark:bg-zinc-900 pt-4 pb-2">
                  <div className="w-20 h-20 mx-auto bg-legacy-blue/10 rounded-2xl flex items-center justify-center mb-6 relative">
                    <item.icon className="w-10 h-10 text-legacy-blue" />
                    <span className="absolute -top-2 -right-2 w-7 h-7 bg-legacy-green text-white rounded-full flex items-center justify-center text-sm font-bold">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="text-lg font-semibold mb-3">{item.title}</h3>
                  <p className="text-sm text-muted-foreground px-4">{item.desc}</p>
                </div>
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
              <Button size="lg" className="btn-primary-gradient h-12 px-8 rounded-full" data-testid="button-create-how">
                Start Your Video Gift
                <ArrowRight className="ml-2 w-4 h-4" />
              </Button>
            </Link>
          </motion.div>
        </div>
      </section>

      <section id="reviews" className="py-20 bg-muted/30">
        <div className="container-width">
          <motion.div 
            className="text-center mb-14"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-3xl sm:text-4xl font-bold mb-4">Customer Reactions</h2>
            <div className="flex items-center justify-center gap-2 mb-2">
              {[1,2,3,4,5].map(i => (
                <Star key={i} className="w-5 h-5 fill-yellow-400 text-yellow-400" />
              ))}
            </div>
            <p className="text-muted-foreground">4.9/5 from 237+ happy customers</p>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-6">
            {[
              { quote: "TEARS!! She said, 'Best gift I have ever received'", author: "Sarah K." },
              { quote: "He was shocked... He was laughing and crying all together and said it was the best gift ever!", author: "Michelle R." },
              { quote: "Can't stop talking about the video!! It was incredible! Watched it 3 times already!!", author: "David L." }
            ].map((item, i) => (
              <motion.div
                key={i}
                className="bg-white dark:bg-zinc-800 rounded-xl p-6 border border-border shadow-sm"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                data-testid={`review-${i}`}
              >
                <div className="flex gap-1 mb-4">
                  {[1,2,3,4,5].map(j => (
                    <Star key={j} className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                  ))}
                </div>
                <p className="text-foreground mb-4 italic">"{item.quote}"</p>
                <p className="text-sm text-muted-foreground font-medium">- {item.author}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-20 bg-legacy-blue text-white">
        <div className="container-width text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-3xl sm:text-4xl font-bold mb-4">
              Ready to create something special?
            </h2>
            <p className="text-white/80 mb-8 max-w-xl mx-auto">
              Start collecting video messages today and give a gift they'll cherish forever.
            </p>
            <Link href="/create">
              <Button size="lg" className="bg-white text-legacy-blue hover:bg-white/90 h-12 px-8 rounded-full font-semibold" data-testid="button-create-cta">
                Get Started Free
                <ArrowRight className="ml-2 w-4 h-4" />
              </Button>
            </Link>
          </motion.div>
        </div>
      </section>

      <footer className="py-12 bg-white dark:bg-zinc-900 border-t border-border">
        <div className="container-width">
          <div className="flex flex-col md:flex-row justify-between items-center gap-6">
            <div className="flex items-center gap-3">
              <img src={logoUrl} alt="103Legacy" className="h-6" />
              <span className="text-sm text-muted-foreground">
                Turning memories into timeless gifts
              </span>
            </div>
            <div className="flex items-center gap-6 text-sm text-muted-foreground">
              <a href="#" className="hover:text-foreground transition-colors">Privacy</a>
              <a href="#" className="hover:text-foreground transition-colors">Terms</a>
              <a href="#" className="hover:text-foreground transition-colors">Support</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
