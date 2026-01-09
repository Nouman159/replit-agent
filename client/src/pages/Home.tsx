import { Link } from "wouter";
import { ArrowRight, Video, Gift, Users, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";

export default function Home() {
  const fadeIn = {
    initial: { opacity: 0, y: 20 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.6 }
  };

  return (
    <div className="flex flex-col min-h-screen">
      {/* Hero Section */}
      <section className="relative overflow-hidden pt-24 pb-16 lg:pt-32 lg:pb-24">
        <div className="absolute inset-0 z-[-1] bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-primary/20 via-background to-background" />
        
        <div className="container-width text-center">
          <motion.div {...fadeIn}>
            <span className="inline-block py-1 px-3 rounded-full bg-primary/10 text-primary font-medium text-sm mb-6 border border-primary/20">
              🎁 The Perfect Group Gift
            </span>
            <h1 className="text-5xl md:text-7xl font-display font-extrabold text-foreground mb-6 leading-tight">
              Turn shared memories <br />
              into <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-orange-600">timeless gifts</span>
            </h1>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto mb-10 leading-relaxed">
              Collect video messages from friends and family effortlessly. We compile them into a beautiful, professional video gift they'll cherish forever.
            </p>
            
            <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
              <Link href="/create">
                <Button size="lg" className="btn-primary-gradient h-14 px-8 text-lg rounded-full">
                  Start a Project
                  <ArrowRight className="ml-2 w-5 h-5" />
                </Button>
              </Link>
              <Link href="/examples">
                <Button variant="outline" size="lg" className="h-14 px-8 text-lg rounded-full border-2 hover:bg-muted/50">
                  View Examples
                </Button>
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* How it Works */}
      <section className="py-24 bg-white dark:bg-zinc-900 border-y border-border/50">
        <div className="container-width">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-display font-bold mb-4">Simple as 1-2-3</h2>
            <p className="text-muted-foreground">No editing skills required. We handle the hard part.</p>
          </div>

          <div className="grid md:grid-cols-3 gap-12 relative">
            {/* Connecting line */}
            <div className="hidden md:block absolute top-12 left-0 w-full h-0.5 bg-gradient-to-r from-transparent via-border to-transparent" />

            <div className="relative z-10 bg-background pt-4 text-center">
              <div className="w-20 h-20 mx-auto bg-primary/10 rounded-2xl flex items-center justify-center mb-6 shadow-sm border border-primary/20">
                <Users className="w-10 h-10 text-primary" />
              </div>
              <h3 className="text-xl font-bold mb-3">1. Create & Invite</h3>
              <p className="text-muted-foreground px-4">Set up a project page in seconds and share the link with friends and family.</p>
            </div>

            <div className="relative z-10 bg-background pt-4 text-center">
              <div className="w-20 h-20 mx-auto bg-blue-500/10 rounded-2xl flex items-center justify-center mb-6 shadow-sm border border-blue-500/20">
                <Video className="w-10 h-10 text-blue-500" />
              </div>
              <h3 className="text-xl font-bold mb-3">2. They Upload</h3>
              <p className="text-muted-foreground px-4">Contributors record or upload videos directly from their phone. No login needed.</p>
            </div>

            <div className="relative z-10 bg-background pt-4 text-center">
              <div className="w-20 h-20 mx-auto bg-green-500/10 rounded-2xl flex items-center justify-center mb-6 shadow-sm border border-green-500/20">
                <Gift className="w-10 h-10 text-green-500" />
              </div>
              <h3 className="text-xl font-bold mb-3">3. We Deliver</h3>
              <p className="text-muted-foreground px-4">We professionally edit and compile everything into a stunning final video gift.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Testimonials/Trust */}
      <section className="py-24">
        <div className="container-width">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div className="relative rounded-3xl overflow-hidden aspect-[4/3] shadow-2xl">
              {/* scenic mountain landscape - using unsplash for vibe */}
              <img 
                src="https://images.unsplash.com/photo-1511895426328-dc8714191300?w=1200&h=900&fit=crop" 
                alt="Happy group watching video" 
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent flex items-end p-8">
                <div className="text-white">
                  <div className="flex gap-1 mb-2">
                    {[1,2,3,4,5].map(i => <Star key={i} className="w-5 h-5 fill-yellow-400 text-yellow-400" />)}
                  </div>
                  <p className="font-medium text-lg">"My mom cried tears of joy. Best gift ever!"</p>
                  <p className="opacity-80 text-sm mt-1">- Sarah Jenkins</p>
                </div>
              </div>
            </div>
            <div>
              <h2 className="text-3xl md:text-5xl font-display font-bold mb-6">Perfect for every big occasion</h2>
              <div className="space-y-6">
                {[
                  "🎂 Milestone Birthdays (30th, 50th, 80th)",
                  "💍 Weddings & Anniversaries",
                  "🎓 Graduations & Retirements",
                  "👶 Baby Showers & Gender Reveals"
                ].map((item, i) => (
                  <div key={i} className="flex items-center gap-4 p-4 rounded-xl border border-border hover:border-primary/50 transition-colors bg-card shadow-sm">
                    <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <Star className="w-5 h-5 text-primary" />
                    </div>
                    <span className="font-medium text-lg">{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
