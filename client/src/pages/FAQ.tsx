import { Link } from "wouter";
import { ChevronDown, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { useState } from "react";

export default function FAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const faqs = [
    {
      q: "How does it work?",
      a: "You buy the card, share one link, contributors record from their phones, and we compile the final montage for the card."
    },
    {
      q: "Do contributors need an app?",
      a: "No. They just tap the link and upload/record. Works on any smartphone browser."
    },
    {
      q: "How long should each video be?",
      a: "Keep it short and heartfelt — about 15–60 seconds is perfect. This keeps the final montage engaging."
    },
    {
      q: "How many people can contribute?",
      a: "As many as you want! Most projects average ~24 contributors, but there's no limit."
    },
    {
      q: "How fast can I get it?",
      a: "Typically set up instantly, and the card can ship about 2 days after the last video is completed (timing may vary based on shipping location)."
    },
    {
      q: "Can I review the video before it ships?",
      a: "Yes — if you choose the review option, we'll send a preview before finalizing. You can request changes if needed."
    },
    {
      q: "What video formats work?",
      a: "Best playback format is MP4. Some iPhone videos may need conversion, but we handle that for you."
    },
    {
      q: "Is this private?",
      a: "Yes. Only people with your invite link can submit videos. Your project is not publicly visible."
    },
    {
      q: "What if someone submits the wrong video?",
      a: "Contact support and we'll help replace it. We can remove or swap videos before the final compilation."
    },
    {
      q: "What if I need help inviting people?",
      a: "Text or email us — we'll help you craft the perfect invite message and get responses fast."
    },
    {
      q: "Can I reuse the card later?",
      a: "Yes. You can upload new MP4 videos later. The card stores one video at a time, which you can replace whenever you want."
    },
    {
      q: "What's your refund policy?",
      a: "We want you to be completely satisfied. If there's an issue, contact support and we'll make it right. See our full refund policy for details."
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
            <Link href="/how-it-works" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
              How It Works
            </Link>
            <Link href="/pricing" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
              Pricing
            </Link>
            <Link href="/faq" className="text-sm font-medium text-foreground">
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
            <h1 className="text-4xl sm:text-5xl font-bold mb-6">Frequently Asked Questions</h1>
            <p className="text-lg text-muted-foreground">
              Everything you need to know about creating your video gift.
            </p>
          </motion.div>

          <div className="max-w-3xl mx-auto space-y-3">
            {faqs.map((faq, i) => (
              <motion.div
                key={i}
                className="border border-border rounded-lg overflow-hidden"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.03 }}
              >
                <button
                  className="w-full flex items-center justify-between p-5 text-left hover:bg-muted/30 transition-colors"
                  onClick={() => setOpenIndex(openIndex === i ? null : i)}
                  data-testid={`faq-${i}`}
                >
                  <span className="font-semibold pr-4">{faq.q}</span>
                  <ChevronDown 
                    className={`w-5 h-5 flex-shrink-0 text-muted-foreground transition-transform ${openIndex === i ? 'rotate-180' : ''}`} 
                  />
                </button>
                {openIndex === i && (
                  <div className="px-5 pb-5 text-muted-foreground">
                    {faq.a}
                  </div>
                )}
              </motion.div>
            ))}
          </div>

          <motion.div
            className="max-w-xl mx-auto mt-16 text-center"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <p className="text-muted-foreground mb-4">Still have questions?</p>
            <Link href="/contact">
              <Button variant="outline">
                <MessageCircle className="mr-2 w-4 h-4" />
                Contact Support
              </Button>
            </Link>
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
