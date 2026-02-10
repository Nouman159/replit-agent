import { Switch, Route, useLocation } from "wouter";
import { useEffect, lazy, Suspense, useRef } from "react";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Loader2 } from "lucide-react";
import { usePrefetchOnIdle } from "@/hooks/use-prefetch";

// Redirect 103legacy.co to 103legacy.com
function useDomainRedirect() {
  useEffect(() => {
    const hostname = window.location.hostname;
    if (hostname === '103legacy.co' || hostname === 'www.103legacy.co') {
      const newUrl = window.location.href.replace(hostname, '103legacy.com');
      window.location.replace(newUrl);
    }
  }, []);
}

// Track page views for analytics
function usePageViewTracking() {
  const [location] = useLocation();
  const lastPath = useRef<string>("");
  
  useEffect(() => {
    // Only track if path changed
    if (location !== lastPath.current) {
      lastPath.current = location;
      fetch("/api/analytics/pageview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ path: location }),
      }).catch(() => {}); // Silently fail
    }
  }, [location]);
}

// Mobile keyboard optimization - scroll input into view when focused
// Only activates on mobile devices (viewport < 768px or touch device)
function useMobileInputFocus() {
  useEffect(() => {
    const handleFocus = (e: FocusEvent) => {
      // Only run on mobile devices
      const isMobile = window.innerWidth < 768 || 'ontouchstart' in window;
      if (!isMobile) return;

      const target = e.target as HTMLElement;
      if (
        target.tagName === 'INPUT' || 
        target.tagName === 'TEXTAREA' || 
        target.getAttribute('contenteditable') === 'true'
      ) {
        // Check if element is actually obscured (below viewport center)
        const rect = target.getBoundingClientRect();
        const viewportHeight = window.innerHeight;
        const isObscured = rect.bottom > viewportHeight * 0.6;
        
        if (isObscured) {
          // Small delay to let keyboard appear
          setTimeout(() => {
            target.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }, 300);
        }
      }
    };

    document.addEventListener('focusin', handleFocus);
    return () => document.removeEventListener('focusin', handleFocus);
  }, []);
}

// Eager load the home page for fastest initial load
import Home from "@/pages/Home";

// Lazy load all other pages - they load only when visited
const HowItWorks = lazy(() => import("@/pages/HowItWorks"));
const Pricing = lazy(() => import("@/pages/Pricing"));
const FAQ = lazy(() => import("@/pages/FAQ"));
const Contact = lazy(() => import("@/pages/Contact"));
const CreateProject = lazy(() => import("@/pages/CreateProject"));
const ContributorUpload = lazy(() => import("@/pages/ContributorUpload"));
const ProjectDashboard = lazy(() => import("@/pages/ProjectDashboard"));
const AdminDashboard = lazy(() => import("@/pages/AdminDashboard"));
const Signup = lazy(() => import("@/pages/Signup"));
const EmailSignup = lazy(() => import("@/pages/EmailSignup"));
const Login = lazy(() => import("@/pages/Login"));
const Verify = lazy(() => import("@/pages/Verify"));
const Projects = lazy(() => import("@/pages/Projects"));
const ProjectPreview = lazy(() => import("@/pages/ProjectPreview"));
const PublicProjectDashboard = lazy(() => import("@/pages/PublicProjectDashboard"));
const MyProjects = lazy(() => import("@/pages/MyProjects"));
const VocalRecorder = lazy(() => import("@/pages/VocalRecorder"));
const NotFound = lazy(() => import("@/pages/not-found"));
const CampaignLanding = lazy(() => import("@/pages/CampaignLanding"));
const LandingVisual = lazy(() => import("@/pages/LandingVisual"));
const CheckoutSuccess = lazy(() => import("@/pages/CheckoutSuccess"));
const EmbeddedCheckout = lazy(() => import("@/pages/EmbeddedCheckout"));
const UpsellPage = lazy(() => import("@/pages/UpsellPage"));
const PackageSelection = lazy(() => import("@/pages/PackageSelection"));
const GiftReveal = lazy(() => import("@/pages/GiftReveal"));
const OrganizationDashboard = lazy(() => import("@/pages/OrganizationDashboard"));
const ForgotPassword = lazy(() => import("@/pages/ForgotPassword"));
const ResetPassword = lazy(() => import("@/pages/ResetPassword"));
const VerifyEmail = lazy(() => import("@/pages/VerifyEmail"));
const PhoneLogin = lazy(() => import("@/pages/PhoneLogin"));
const PhoneSignup = lazy(() => import("@/pages/PhoneSignup"));
const AccountSettings = lazy(() => import("@/pages/AccountSettings"));
const BirthdayLandingPage = lazy(() => import("@/pages/BirthdayLandingPage"));

// Loading spinner for lazy-loaded pages
function PageLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F7F3ED] dark:bg-[#0B0B0B]">
      <Loader2 className="w-8 h-8 animate-spin text-[#C9A36A]" />
    </div>
  );
}

function Router() {
  // Track page views for analytics
  usePageViewTracking();
  
  return (
    <Suspense fallback={<PageLoader />}>
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/how-it-works" component={HowItWorks} />
        <Route path="/pricing" component={Pricing} />
        <Route path="/faq" component={FAQ} />
        <Route path="/contact" component={Contact} />
        <Route path="/create" component={CreateProject} />
        <Route path="/c/:token" component={ContributorUpload} />
        <Route path="/vocal/:token" component={VocalRecorder} />
        <Route path="/preview/:token" component={ProjectPreview} />
        <Route path="/view/:token" component={PublicProjectDashboard} />
        <Route path="/p/:id" component={ProjectDashboard} />
        <Route path="/project/:id" component={ProjectDashboard} />
        <Route path="/admin" component={AdminDashboard} />
        <Route path="/signup" component={Signup} />
        <Route path="/email-signup" component={EmailSignup} />
        <Route path="/login" component={Login} />
        <Route path="/forgot-password" component={ForgotPassword} />
        <Route path="/reset-password" component={ResetPassword} />
        <Route path="/verify" component={Verify} />
        <Route path="/verify-email" component={VerifyEmail} />
        <Route path="/phone-login" component={PhoneLogin} />
        <Route path="/phone-signup" component={PhoneSignup} />
        <Route path="/settings" component={AccountSettings} />
        <Route path="/projects" component={Projects} />
        <Route path="/my-projects" component={MyProjects} />
        <Route path="/lp/:slug" component={CampaignLanding} />
        <Route path="/landing" component={LandingVisual} />
        <Route path="/checkout/success" component={CheckoutSuccess} />
        <Route path="/checkout/upsell/:projectId" component={UpsellPage} />
        <Route path="/packages/:projectId" component={PackageSelection} />
        <Route path="/checkout/:projectId/:packageTier" component={EmbeddedCheckout} />
        <Route path="/gift/:token" component={GiftReveal} />
        <Route path="/org/:slug" component={OrganizationDashboard} />
        <Route path="/birthday" component={BirthdayLandingPage} />
        <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
}

function App() {
  // Redirect 103legacy.co to 103legacy.com
  useDomainRedirect();
  
  // Enable mobile keyboard optimization globally
  useMobileInputFocus();
  
  // Prefetch common routes when browser is idle (after initial load)
  usePrefetchOnIdle(['/how-it-works', '/pricing', '/create', '/login']);
  
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
