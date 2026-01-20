import { useCallback, useEffect } from "react";

const prefetchedRoutes = new Set<string>();

export function usePrefetchRoute() {
  const prefetch = useCallback((routePath: string) => {
    if (prefetchedRoutes.has(routePath)) return;
    prefetchedRoutes.add(routePath);
    
    const routeModules: Record<string, () => Promise<unknown>> = {
      '/how-it-works': () => import('@/pages/HowItWorks'),
      '/pricing': () => import('@/pages/Pricing'),
      '/faq': () => import('@/pages/FAQ'),
      '/contact': () => import('@/pages/Contact'),
      '/create': () => import('@/pages/CreateProject'),
      '/my-projects': () => import('@/pages/MyProjects'),
      '/admin': () => import('@/pages/AdminDashboard'),
      '/signup': () => import('@/pages/Signup'),
      '/login': () => import('@/pages/Login'),
    };

    const loader = routeModules[routePath];
    if (loader) {
      loader().catch(() => {
        prefetchedRoutes.delete(routePath);
      });
    }
  }, []);

  return prefetch;
}

export function usePrefetchOnHover(routePath: string) {
  const prefetch = usePrefetchRoute();
  
  return {
    onMouseEnter: () => prefetch(routePath),
    onFocus: () => prefetch(routePath),
  };
}

export function usePrefetchOnIdle(routes: string[]) {
  const prefetch = usePrefetchRoute();
  
  useEffect(() => {
    const hasRIC = typeof window !== 'undefined' && 'requestIdleCallback' in window;
    
    if (hasRIC) {
      const id = window.requestIdleCallback(() => {
        routes.forEach(route => prefetch(route));
      }, { timeout: 3000 });
      return () => window.cancelIdleCallback(id);
    }
    
    const id = setTimeout(() => {
      routes.forEach(route => prefetch(route));
    }, 2000);
    return () => clearTimeout(id);
  }, [routes, prefetch]);
}
