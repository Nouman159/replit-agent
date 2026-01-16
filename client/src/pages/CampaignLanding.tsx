import { useEffect, useRef } from "react";
import { useRoute, Link, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Loader2, Heart, ArrowRight, Video, Users, Gift, Check } from "lucide-react";
import { motion } from "framer-motion";
import type { Campaign } from "@shared/schema";
import CustomerReactionsSection from "@/components/CustomerReactionsSection";

export default function CampaignLanding() {
  const [, params] = useRoute("/lp/:slug");
  const [, setLocation] = useLocation();
  const slug = params?.slug;
  const viewTracked = useRef(false);

  const { data: campaign, isLoading, error } = useQuery<Campaign>({
    queryKey: ["/api/campaigns", slug],
    queryFn: async () => {
      const response = await fetch(`/api/campaigns/${slug}`);
      if (!response.ok) {
        throw new Error("Campaign not found");
      }
      return response.json();
    },
    enabled: !!slug,
  });

  useEffect(() => {
    if (campaign && slug && !viewTracked.current) {
      viewTracked.current = true;
      fetch(`/api/campaigns/${slug}/view`, { method: "POST" }).catch(() => {});
    }
  }, [campaign, slug]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F3ED] dark:bg-[#0B0B0B]">
        <Loader2 className="w-8 h-8 animate-spin text-[#C9A36A]" />
      </div>
    );
  }

  if (error || !campaign) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F7F3ED] dark:bg-[#0B0B0B] px-4">
        <div className="text-center max-w-md">
          <h1 className="text-2xl font-semibold text-[#0B0B0B] dark:text-[#F7F3ED] mb-4">
            Campaign Not Found
          </h1>
          <p className="text-[#0B0B0B]/60 dark:text-[#F7F3ED]/60 mb-6">
            This campaign link may have expired or doesn't exist.
          </p>
          <Link href="/">
            <Button className="bg-[#C9A36A] hover:bg-[#C9A36A]/90 text-white">
              Go to Homepage
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const handleStartProject = () => {
    const occasionParam = encodeURIComponent(campaign.occasionType);
    setLocation(`/create?occasion=${occasionParam}&campaign=${slug}`);
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#F7F3ED] dark:bg-[#0B0B0B]">
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-[#F7F3ED]/95 dark:bg-[#0B0B0B]/95 backdrop-blur-md border-b border-[#0B0B0B]/5 dark:border-[#F7F3ED]/5">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex items-center justify-between h-16">
          <Link href="/">
            <div className="flex items-center gap-2 cursor-pointer">
              <div className="w-8 h-8 rounded-full bg-[#C9A36A] flex items-center justify-center">
                <Heart className="w-4 h-4 text-white fill-white" />
              </div>
              <span className="text-xl font-semibold tracking-tight text-[#0B0B0B] dark:text-[#F7F3ED]">
                103Legacy
              </span>
            </div>
          </Link>
          <Button 
            onClick={handleStartProject}
            className="bg-[#C9A36A] hover:bg-[#C9A36A]/90 text-white rounded-full px-5"
            data-testid="button-start-header"
          >
            {campaign.ctaText || "Start Your Project"}
          </Button>
        </div>
      </header>

      {/* Hero Section */}
      <section className="pt-32 pb-16 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold text-[#0B0B0B] dark:text-[#F7F3ED] mb-6 leading-tight">
              {campaign.title}
            </h1>
            {campaign.subtitle && (
              <p className="text-xl sm:text-2xl text-[#0B0B0B]/70 dark:text-[#F7F3ED]/70 mb-8 max-w-2xl mx-auto">
                {campaign.subtitle}
              </p>
            )}
            {campaign.description && (
              <p className="text-lg text-[#0B0B0B]/60 dark:text-[#F7F3ED]/60 mb-10 max-w-xl mx-auto">
                {campaign.description}
              </p>
            )}
            <Button
              onClick={handleStartProject}
              size="lg"
              className="bg-[#C9A36A] hover:bg-[#C9A36A]/90 text-white text-lg px-8 py-6 rounded-full shadow-lg"
              data-testid="button-start-hero"
            >
              {campaign.ctaText || "Start Your Project"}
              <ArrowRight className="ml-2 w-5 h-5" />
            </Button>
          </motion.div>

          {campaign.heroImageUrl && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="mt-12"
            >
              <img 
                src={campaign.heroImageUrl} 
                alt={campaign.title}
                className="w-full max-w-2xl mx-auto rounded-2xl shadow-xl"
              />
            </motion.div>
          )}
        </div>
      </section>

      {/* How It Works */}
      <section className="py-16 px-4 bg-white/50 dark:bg-white/5">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-3xl font-bold text-center text-[#0B0B0B] dark:text-[#F7F3ED] mb-12">
            How It Works
          </h2>
          <div className="grid md:grid-cols-3 gap-8">
            {[
              { icon: Gift, title: "Create Your Project", desc: "Tell us about the recipient and set a deadline for video collection." },
              { icon: Users, title: "Invite Contributors", desc: "Share one simple link. Everyone records from their phone — no app needed." },
              { icon: Video, title: "Receive Your Keepsake", desc: "We compile everything into a beautiful montage and deliver it to you." },
            ].map((step, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: i * 0.1 }}
                viewport={{ once: true }}
                className="text-center"
              >
                <div className="w-16 h-16 rounded-full bg-[#C9A36A]/10 flex items-center justify-center mx-auto mb-4">
                  <step.icon className="w-8 h-8 text-[#C9A36A]" />
                </div>
                <h3 className="text-xl font-semibold text-[#0B0B0B] dark:text-[#F7F3ED] mb-2">
                  {step.title}
                </h3>
                <p className="text-[#0B0B0B]/60 dark:text-[#F7F3ED]/60">
                  {step.desc}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Customer Reactions */}
      <CustomerReactionsSection />

      {/* Benefits */}
      <section className="py-16 px-4">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-3xl font-bold text-center text-[#0B0B0B] dark:text-[#F7F3ED] mb-12">
            Why Choose 103Legacy
          </h2>
          <div className="grid sm:grid-cols-2 gap-6">
            {[
              "No app downloads required for contributors",
              "Professional video compilation included",
              "Premium keepsake video card option",
              "Fast turnaround — ships in days",
              "Works for any celebration",
              "Real human support via text or email",
            ].map((benefit, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -10 }}
                whileInView={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.4, delay: i * 0.05 }}
                viewport={{ once: true }}
                className="flex items-center gap-3"
              >
                <div className="w-6 h-6 rounded-full bg-[#C9A36A]/20 flex items-center justify-center flex-shrink-0">
                  <Check className="w-4 h-4 text-[#C9A36A]" />
                </div>
                <span className="text-[#0B0B0B] dark:text-[#F7F3ED]">{benefit}</span>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-20 px-4 bg-[#C9A36A]/10">
        <div className="max-w-2xl mx-auto text-center">
          <h2 className="text-3xl font-bold text-[#0B0B0B] dark:text-[#F7F3ED] mb-4">
            Ready to Create Something Special?
          </h2>
          <p className="text-lg text-[#0B0B0B]/70 dark:text-[#F7F3ED]/70 mb-8">
            Start collecting video messages today. It takes less than 2 minutes.
          </p>
          <Button
            onClick={handleStartProject}
            size="lg"
            className="bg-[#C9A36A] hover:bg-[#C9A36A]/90 text-white text-lg px-8 py-6 rounded-full shadow-lg"
            data-testid="button-start-cta"
          >
            {campaign.ctaText || "Start Your Project"}
            <ArrowRight className="ml-2 w-5 h-5" />
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-4 border-t border-[#0B0B0B]/5 dark:border-[#F7F3ED]/5">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-full bg-[#C9A36A] flex items-center justify-center">
              <Heart className="w-3 h-3 text-white fill-white" />
            </div>
            <span className="text-sm text-[#0B0B0B]/60 dark:text-[#F7F3ED]/60">
              103Legacy
            </span>
          </div>
          <div className="flex items-center gap-4 text-sm text-[#0B0B0B]/60 dark:text-[#F7F3ED]/60">
            <Link href="/" className="hover:text-[#C9A36A]">Home</Link>
            <Link href="/pricing" className="hover:text-[#C9A36A]">Pricing</Link>
            <Link href="/faq" className="hover:text-[#C9A36A]">FAQ</Link>
            <Link href="/contact" className="hover:text-[#C9A36A]">Contact</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
