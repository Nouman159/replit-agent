import { Link } from "wouter";
import { ArrowRight, Users, Video, Gift, MessageCircle, Check, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";

export default function HowItWorks() {
  const steps = [
    {
      number: "1",
      title: "Buy the card + create your project",
      description: "Purchase your keepsake video card and set up your project with the recipient's name and occasion. It takes less than 2 minutes.",
      details: [
        "Choose your occasion (birthday, retirement, anniversary, etc.)",
        "Enter the recipient's name",
        "Set a deadline for video submissions"
      ]
    },
    {
      number: "2",
      title: "Share your invite link in a group chat",
      description: "Copy your unique invite link and share it with friends and family via text, email, or any messaging app.",
      details: [
        "One link works for everyone",
        "No app download required",
        "Contributors can record or upload from their phone"
      ]
    },
    {
      number: "3",
      title: "Friends and family record short videos",
      description: "Contributors tap the link, record a short message (15-60 seconds), and submit. It's that simple.",
      details: [
        "Works on any smartphone",
        "Option to record or upload existing videos",
        "15-60 seconds is the sweet spot"
      ]
    },
    {
      number: "4",
      title: "We compile your vertical montage",
      description: "Our team puts together a beautiful vertical montage of all the videos. Optional pro editing adds captions, music, and polish.",
      details: [
        "Professional vertical format",
        "Optional: captions, music, pacing polish",
        "DIY option available if you prefer"
      ]
    },
    {
      number: "5",
      title: "Approve + we deliver the keepsake card",
      description: "Review the final video (optional), then we load it onto your premium linen video card and ship it to you or directly to the recipient.",
      details: [
        "Preview before finalizing (optional)",
        "Ships ~2 days after last video",
        "Premium linen card with 1080p screen"
      ]
    }
  ];

  return (
    <div className="flex flex-col min-h-screen bg-background">
      <header className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-md border-b border-border/50">
        <div className="container-width flex items-center justify-between h-16">
          <Link href="/">
            <span className="text-xl font-semibold tracking-tight">103Legacy</span>
          </Link>
          
          <nav className="hidden md:flex items-center gap-8">
            <Link href="/how-it-works" className="text-sm font-medium text-foreground">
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
            <h1 className="text-4xl sm:text-5xl font-bold mb-6">How It Works</h1>
            <p className="text-lg text-muted-foreground">
              Creating a video gift is effortless. Here's the step-by-step process.
            </p>
          </motion.div>

          <div className="max-w-3xl mx-auto space-y-12">
            {steps.map((step, i) => (
              <motion.div
                key={i}
                className="flex gap-6"
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
              >
                <div className="flex-shrink-0">
                  <div className="w-12 h-12 rounded-full border-2 border-foreground flex items-center justify-center">
                    <span className="text-lg font-semibold">{step.number}</span>
                  </div>
                </div>
                <div className="flex-1">
                  <h3 className="text-xl font-semibold mb-2">{step.title}</h3>
                  <p className="text-muted-foreground mb-4">{step.description}</p>
                  <ul className="space-y-2">
                    {step.details.map((detail, j) => (
                      <li key={j} className="flex items-center gap-3 text-sm">
                        <div className="w-5 h-5 rounded-full gold-bg flex items-center justify-center flex-shrink-0">
                          <Check className="w-3 h-3 text-white" />
                        </div>
                        <span>{detail}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </motion.div>
            ))}
          </div>

          <motion.div 
            className="text-center mt-16"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <Link href="/create">
              <Button size="lg" className="btn-primary-solid h-14 px-10">
                Get Started
                <ArrowRight className="ml-2 w-4 h-4" />
              </Button>
            </Link>
          </motion.div>
        </section>
      </main>

      <section className="py-16 bg-foreground text-background">
        <div className="container-width text-center">
          <h2 className="text-2xl sm:text-3xl font-bold mb-4">Need help getting started?</h2>
          <p className="text-background/70 mb-6">
            Text or email us — we'll make sure this becomes the best gift you've ever given.
          </p>
          <Link href="/contact">
            <Button variant="outline" className="border-background/20 text-background hover:bg-background/10">
              <MessageCircle className="mr-2 w-4 h-4" />
              Contact Support
            </Button>
          </Link>
        </div>
      </section>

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
