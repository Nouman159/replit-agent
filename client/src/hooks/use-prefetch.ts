import { useCallback, useEffect } from "react";

const prefetchedRoutes = new Set<string>();

type IdleCallbackHandle = number;
type IdleRequestCallback = (deadline: { didTimeout: boolean; timeRemaining: () => number }) => void;

declare global {
  interface Window {
    requestIdleCallback?: (callback: IdleRequestCallback, options?: { timeout: number }) => IdleCallbackHandle;
    cancelIdleCallback?: (handle: IdleCallbackHandle) => void;
  }
}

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
    const ric = window.requestIdleCallback;
    const cic = window.cancelIdleCallback;
    
    if (ric && cic) {
      const id = ric(() => {
        routes.forEach(route => prefetch(route));
      }, { timeout: 3000 });
      return () => cic(id);
    } else {
      const id = window.setTimeout(() => {
        routes.forEach(route => prefetch(route));
      }, 2000);
      return () => window.clearTimeout(id);
    }
  }, [routes, prefetch]);
}
