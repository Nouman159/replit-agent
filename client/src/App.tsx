import { Switch, Route } from "wouter";
import { useEffect } from "react";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";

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
import Home from "@/pages/Home";
import HowItWorks from "@/pages/HowItWorks";
import Pricing from "@/pages/Pricing";
import FAQ from "@/pages/FAQ";
import Contact from "@/pages/Contact";
import CreateProject from "@/pages/CreateProject";
import ContributorUpload from "@/pages/ContributorUpload";
import ProjectDashboard from "@/pages/ProjectDashboard";
import AdminDashboard from "@/pages/AdminDashboard";
import Signup from "@/pages/Signup";
import Login from "@/pages/Login";
import Verify from "@/pages/Verify";
import Projects from "@/pages/Projects";
import ProjectPreview from "@/pages/ProjectPreview";
import MyProjects from "@/pages/MyProjects";
import VocalRecorder from "@/pages/VocalRecorder";
import NotFound from "@/pages/not-found";

function Router() {
  return (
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
      <Route path="/p/:id" component={ProjectDashboard} />
      <Route path="/project/:id" component={ProjectDashboard} />
      <Route path="/admin" component={AdminDashboard} />
      <Route path="/signup" component={Signup} />
      <Route path="/login" component={Login} />
      <Route path="/verify" component={Verify} />
      <Route path="/projects" component={Projects} />
      <Route path="/my-projects" component={MyProjects} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  // Enable mobile keyboard optimization globally
  useMobileInputFocus();
  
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
